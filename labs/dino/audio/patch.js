// MADE BY THE SOUND LAB, do not edit it here: tools/sync.mjs dino, from the Sound Lab at commit fdbed75. Change the engine (engine.js) or a sound (sounds/dino.js) there and sync again.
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
  //  DINO — THE OPENING'S TALK (2026-12-25): what is said at the table, over the speaker and by your partner, as the game's
  //  maker chose it: recorded, with two more voices for the scientists ("George leads, Bella reports", heard by him in one
  //  film of the candidates; these are the very takes of that film). Your partner's three lines are in both voices, as above.
  //  Made ready as the lines above (rigs/slice-1/sound/make_voice.sh: silence off, -20 LUFS); every clip was read back word
  //  for word by speech to text (~/pw/elevenlabs/dino-people/opening/ready/READY.json). As recorded: no `semi`.
  //  THE COUNTDOWN'S WORDS in LEAD OPENING IN, seconds from its start: "three" 0.70, "two" 2.02, "one" 3.50, over at 3.81:
  //  whatever shows the numbers shows them at those moments.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — MAN WERE READY': { group: 'PEOPLE', project: 'dino', name: 'Man: "We\'re ready. Let\'s go."', kind: 'perc', dur: 2.05, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/man_were_ready.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.03, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },
  'DINO — MAN POWER IS OUT': { group: 'PEOPLE', project: 'dino', name: 'Man: "What was that? The power\'s out."', kind: 'perc', dur: 2.43, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/man_power_is_out.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.03, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },
  'DINO — MAN WHERE ARE WE': { group: 'PEOPLE', project: 'dino', name: 'Man: "Where are we?"', kind: 'perc', dur: 1.11, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/man_where_are_we.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.03, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },
  'DINO — WOMAN WERE READY': { group: 'PEOPLE', project: 'dino', name: 'Woman: "We\'re ready. Let\'s go."', kind: 'perc', dur: 1.7, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_were_ready.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.03, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },
  'DINO — WOMAN POWER IS OUT': { group: 'PEOPLE', project: 'dino', name: 'Woman: "What was that? The power\'s out."', kind: 'perc', dur: 2.1, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_power_is_out.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.03, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },
  'DINO — WOMAN WHERE ARE WE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Where are we?"', kind: 'perc', dur: 1.49, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_where_are_we.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.03, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },
  'DINO — LEAD IS EVERYONE READY': { group: 'PEOPLE', project: 'dino', name: 'Head researcher: "Is everyone ready?"', kind: 'perc', dur: 0.96, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/lead_is_everyone_ready.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.03, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },
  'DINO — LEAD OPENING IN': { group: 'PEOPLE', project: 'dino', name: 'Head researcher: "Opening in three, two, one."', kind: 'perc', dur: 3.81, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/lead_opening_in.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.03, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },
  'DINO — SCIENTIST CAPACITORS': { group: 'PEOPLE', project: 'dino', name: 'Scientist: "Capacitors are charged."', kind: 'perc', dur: 1.53, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/scientist_capacitors.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.03, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },
  'DINO — SCIENTIST COOLING': { group: 'PEOPLE', project: 'dino', name: 'Scientist: "Cooling is holding."', kind: 'perc', dur: 1.26, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/scientist_cooling.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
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

  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — GATHERING (SLICE 2, 2026-12-25): what cutting a tree, breaking a boulder, picking berries and drinking sound like. Everything
  //  that is hit is noise and nothing else (the game's maker on a hammer: "A hammer is just a crack. Like a clap."): a short broad burst with
  //  two tiny repeats a few thousandths of a second behind it, over a dull knock and a thump. No pitched note, nothing that rings. Each one
  //  starts at its first sample, with its hit.
  //  KNOBS (VALUE nodes; the game hands them as it does a footstep's: values: { tone, size }):
  //    tone  -1 .. 1, a new random number for every play (0.6 either way is plenty): the crack brighter or duller, the knock higher or lower, the
  //          repeats closer or further apart, so no two strokes are the same
  //    size  0 .. 1, how big the thing is (a thin palm 0, a great tree 1; a boulder a metre across 0.1, one of five metres 0.6)
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — CHOP WOOD': { group: 'TREES', project: 'dino', name: 'Stone axe into a standing trunk (one swing)', kind: 'perc', dur: 0.45, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'cr-f', type: 'filter', name: 'crack', ftype: 'bandpass', freq: 1500, Q: 0.55 },
    { id: 'cr-g', type: 'gain', name: 'crack', gain: 0 },
    { id: 'cr-e', type: 'env', name: 'crack', peak: 1.7, attack: 0, decay: 0.06, sustain: 0 },
    { id: 'r1-f', type: 'filter', name: 'its first repeat', ftype: 'bandpass', freq: 2500, Q: 0.7 },
    { id: 'r1-g', type: 'gain', name: 'its first repeat', gain: 0 },
    { id: 'r1-e', type: 'env', name: 'its first repeat', peak: 0.75, attack: 0, decay: 0.03, sustain: 0 },
    { id: 'r1-d', type: 'delay', name: 'its first repeat, how late', time: 0.0048, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'r2-f', type: 'filter', name: 'its second repeat', ftype: 'bandpass', freq: 1100, Q: 0.7 },
    { id: 'r2-g', type: 'gain', name: 'its second repeat', gain: 0 },
    { id: 'r2-e', type: 'env', name: 'its second repeat', peak: 0.6, attack: 0, decay: 0.035, sustain: 0 },
    { id: 'r2-d', type: 'delay', name: 'its second repeat, how late', time: 0.0115, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'kn-f', type: 'filter', name: 'woody knock', ftype: 'bandpass', freq: 400, Q: 1.1 },
    { id: 'kn-g', type: 'gain', name: 'woody knock', gain: 0 },
    { id: 'kn-e', type: 'env', name: 'woody knock', peak: 2.1, attack: 0, decay: 0.24, sustain: 0 },
    { id: 'th-f', type: 'filter', name: 'thump of the trunk', ftype: 'lowpass', freq: 165, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'thump of the trunk', gain: 0 },
    { id: 'th-e', type: 'env', name: 'thump of the trunk', peak: 2.1, attack: 0, decay: 0.4, sustain: 0 },
    { id: 'ch-f', type: 'filter', name: 'chips', ftype: 'highpass', freq: 3400, Q: 0.7 },
    { id: 'ch-g', type: 'gain', name: 'chips', gain: 0 },
    { id: 'ch-e', type: 'env', name: 'chips', peak: 0.13, attack: 0, decay: 0.16, sustain: 0, delay: 0.014 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>cr-f', type: 'math', name: 'tone moves it', mul: 420 },
    { id: 't>kn-f', type: 'math', name: 'tone moves it', mul: 75 },
    { id: 't>th-f', type: 'math', name: 'tone moves it', mul: 25 },
    { id: 't>r1-d', type: 'math', name: 'tone moves it', mul: 0.0016 },
    { id: 't>r2-d', type: 'math', name: 'tone moves it', mul: -0.004 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: -0.45 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 6200, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.1 },
    { id: 'out', type: 'out', name: 'output', gain: 0.62 },
  ], cables: [
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 'n2', to: 'r1-f' }, { from: 'r1-f', to: 'r1-g' }, { from: 'r1-e', to: 'r1-g', port: 'gain' }, { from: 'r1-g', to: 'r1-d' }, { from: 'r1-d', to: 'sum' },
    { from: 'n', to: 'r2-f' }, { from: 'r2-f', to: 'r2-g' }, { from: 'r2-e', to: 'r2-g', port: 'gain' }, { from: 'r2-g', to: 'r2-d' }, { from: 'r2-d', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'n3', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'sum' },
    { from: 'n2', to: 'ch-f' }, { from: 'ch-f', to: 'ch-g' }, { from: 'ch-e', to: 'ch-g', port: 'gain' }, { from: 'ch-g', to: 'sum' },
    { from: 'tone', to: 't>cr-f' }, { from: 't>cr-f', to: 'cr-f', port: 'freq' }, { from: 'tone', to: 't>kn-f' }, { from: 't>kn-f', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't>th-f' }, { from: 't>th-f', to: 'th-f', port: 'freq' }, { from: 'tone', to: 't>r1-d' }, { from: 't>r1-d', to: 'r1-d', port: 'time' }, { from: 'tone', to: 't>r2-d' }, { from: 't>r2-d', to: 'r2-d', port: 'time' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — TREE CRACKS': { group: 'TREES', project: 'dino', name: 'The trunk gives way (cracks, tearing, a creak, then the crown coming through the air)', kind: 'perc', dur: 4.7, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'cr-f', type: 'filter', name: 'crack', ftype: 'bandpass', freq: 1900, Q: 0.5 },
    { id: 'cr-g', type: 'gain', name: 'crack', gain: 0 },
    { id: 'cr-e1', type: 'env', name: 'crack', peak: 1.25, attack: 0, decay: 0.06, sustain: 0 },
    { id: 'cr-e2', type: 'env', name: 'crack', peak: 0.55, attack: 0, decay: 0.04, sustain: 0, delay: 0.013 },
    { id: 'cr-e3', type: 'env', name: 'crack', peak: 0.35, attack: 0, decay: 0.035, sustain: 0, delay: 0.041 },
    { id: 'cr-e4', type: 'env', name: 'crack', peak: 1.6, attack: 0, decay: 0.1, sustain: 0, delay: 0.3 },
    { id: 'cr-e5', type: 'env', name: 'crack', peak: 1, attack: 0, decay: 0.06, sustain: 0, delay: 0.316 },
    { id: 'cr-e6', type: 'env', name: 'crack', peak: 0.75, attack: 0, decay: 0.06, sustain: 0, delay: 0.344 },
    { id: 'cr-e7', type: 'env', name: 'crack', peak: 0.55, attack: 0, decay: 0.045, sustain: 0, delay: 0.62 },
    { id: 'cr-e8', type: 'env', name: 'crack', peak: 1.35, attack: 0, decay: 0.09, sustain: 0, delay: 0.86 },
    { id: 'cr-e9', type: 'env', name: 'crack', peak: 0.8, attack: 0, decay: 0.06, sustain: 0, delay: 0.873 },
    { id: 'cr-e10', type: 'env', name: 'crack', peak: 0.5, attack: 0, decay: 0.04, sustain: 0, delay: 0.905 },
    { id: 'cr-e11', type: 'env', name: 'crack', peak: 0.5, attack: 0, decay: 0.045, sustain: 0, delay: 1.17 },
    { id: 'cr-e12', type: 'env', name: 'crack', peak: 0.35, attack: 0, decay: 0.04, sustain: 0, delay: 1.43 },
    { id: 'kn-f', type: 'filter', name: 'the wood behind it', ftype: 'bandpass', freq: 380, Q: 0.9 },
    { id: 'kn-g', type: 'gain', name: 'the wood behind it', gain: 0 },
    { id: 'kn-e1', type: 'env', name: 'the wood behind it', peak: 1.4, attack: 0, decay: 0.13, sustain: 0 },
    { id: 'kn-e2', type: 'env', name: 'the wood behind it', peak: 2, attack: 0, decay: 0.24, sustain: 0, delay: 0.3 },
    { id: 'kn-e3', type: 'env', name: 'the wood behind it', peak: 0.8, attack: 0, decay: 0.1, sustain: 0, delay: 0.62 },
    { id: 'kn-e4', type: 'env', name: 'the wood behind it', peak: 1.7, attack: 0, decay: 0.2, sustain: 0, delay: 0.86 },
    { id: 'kn-e5', type: 'env', name: 'the wood behind it', peak: 0.7, attack: 0, decay: 0.1, sustain: 0, delay: 1.17 },
    { id: 'th-f', type: 'filter', name: 'deep in the trunk', ftype: 'lowpass', freq: 130, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'deep in the trunk', gain: 0 },
    { id: 'th-e1', type: 'env', name: 'deep in the trunk', peak: 1.2, attack: 0, decay: 0.25, sustain: 0 },
    { id: 'th-e2', type: 'env', name: 'deep in the trunk', peak: 1.9, attack: 0, decay: 0.4, sustain: 0, delay: 0.302 },
    { id: 'th-e3', type: 'env', name: 'deep in the trunk', peak: 1.5, attack: 0, decay: 0.34, sustain: 0, delay: 0.862 },
    { id: 'th-s', type: 'gain', name: 'deep in the trunk', gain: 0.6 },
    { id: 't1', type: 'noise', name: 'fibres going', freq: 41, steps: 1, loopLen: 1.3, rate: 1, level: 1 },
    { id: 't2', type: 'noise', name: 'fibres going', freq: 29, steps: 1, loopLen: 1, rate: 1, level: 1 },
    { id: 't3', type: 'noise', name: 'fibres going', freq: 17, steps: 1, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'cl', type: 'noise', name: 'in clusters', freq: 9, steps: 1, loopLen: 1.3, rate: 1, level: 0.45 },
    { id: 'lf', type: 'noise', name: 'fibres; leaves', freq: 83, steps: 1, loopLen: 1, rate: 1, level: 0.4 },
    { id: 'te-f', type: 'filter', name: 'tearing', ftype: 'bandpass', freq: 2100, Q: 0.7 },
    { id: 'te-g', type: 'gain', name: 'tearing', gain: 0 },
    { id: 'te-e1', type: 'env', name: 'tearing', peak: 0.8, attack: 0.004, decay: 1.7, sustain: 0 },
    { id: 'te-e2', type: 'env', name: 'tearing', peak: 0.4, attack: 0.3, decay: 2.6, sustain: 0, delay: 0.9 },
    { id: 'te-c', type: 'gain', name: 'tearing', gain: 0.7 },
    { id: 'ri-f', type: 'filter', name: 'fibres pulled apart', ftype: 'bandpass', freq: 2300, Q: 0.5 },
    { id: 'ri-g', type: 'gain', name: 'fibres pulled apart', gain: 0 },
    { id: 'ri-e', type: 'env', name: 'fibres pulled apart', peak: 0.32, attack: 0.004, decay: 2.3, sustain: 0, floor: 0.0064 },
    { id: 'ri-l', type: 'gain', name: 'fibres pulled apart', gain: 0.35 },
    { id: 'ri-c', type: 'gain', name: 'fibres pulled apart', gain: 0.6 },
    { id: 'st', type: 'noise', name: 'stick and slip', freq: 15, steps: 1, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'st-r', type: 'env', name: 'quicker as it leans', peak: 1.7, attack: 1.5, decay: 0.9, sustain: 0, attackCurve: 'lin', delay: 0.1 },
    { id: 'ck-f', type: 'filter', name: 'creak', ftype: 'bandpass', freq: 560, Q: 2.6 },
    { id: 'ck-g', type: 'gain', name: 'creak', gain: 0 },
    { id: 'ck-e', type: 'env', name: 'creak', peak: 0.85, attack: 0.45, decay: 2, sustain: 0, floor: 0.043, delay: 0.04 },
    { id: 'c2-f', type: 'filter', name: 'creak, its upper part', ftype: 'bandpass', freq: 1250, Q: 2.4 },
    { id: 'c2-g', type: 'gain', name: 'creak, its upper part', gain: 0 },
    { id: 'c2-e', type: 'env', name: 'creak, its upper part', peak: 0.5, attack: 0.5, decay: 1.8, sustain: 0, floor: 0.025, delay: 0.04 },
    { id: 'lg-r', type: 'noise', name: 'gusts', freq: 5.3, steps: 1, loopLen: 1.3, rate: 1, level: 0.45 },
    { id: 'lg', type: 'filter', name: 'gusts, rounded', ftype: 'lowpass', freq: 3, Q: 0 },
    { id: 'ru-f', type: 'filter', name: 'the crown through the air', ftype: 'bandpass', freq: 1500, Q: 0.4 },
    { id: 'ru-g', type: 'gain', name: 'the crown through the air', gain: 0 },
    { id: 'ru-e', type: 'env', name: 'the crown through the air', peak: 0.36, attack: 3.45, decay: 0.8, sustain: 0, floor: 0.047, delay: 0.25 },
    { id: 'ru-l', type: 'gain', name: 'the crown through the air', gain: 0.6 },
    { id: 'ru-s', type: 'gain', name: 'the crown through the air', gain: 0.7 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>cr-f', type: 'math', name: 'tone moves it', mul: 380 },
    { id: 't>t1', type: 'math', name: 'tone moves it', mul: 0.2 },
    { id: 't>ck-f', type: 'math', name: 'tone moves it', mul: 90 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 'size', type: 'value', name: 'size', value: 0.5 },
    { id: 's>cr-f', type: 'math', name: 'size moves it', mul: -600 },
    { id: 's>th-s', type: 'math', name: 'size moves it', mul: 0.9 },
    { id: 's>kn-f', type: 'math', name: 'size moves it', mul: -180 },
    { id: 's>ck-f', type: 'math', name: 'size moves it', mul: -260 },
    { id: 's>c2-f', type: 'math', name: 'size moves it', mul: -420 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7000, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.1 },
    { id: 'out', type: 'out', name: 'output', gain: 0.6 },
  ], cables: [
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e1', to: 'cr-g', port: 'gain' }, { from: 'cr-e2', to: 'cr-g', port: 'gain' }, { from: 'cr-e3', to: 'cr-g', port: 'gain' }, { from: 'cr-e4', to: 'cr-g', port: 'gain' }, { from: 'cr-e5', to: 'cr-g', port: 'gain' }, { from: 'cr-e6', to: 'cr-g', port: 'gain' }, { from: 'cr-e7', to: 'cr-g', port: 'gain' }, { from: 'cr-e8', to: 'cr-g', port: 'gain' }, { from: 'cr-e9', to: 'cr-g', port: 'gain' }, { from: 'cr-e10', to: 'cr-g', port: 'gain' }, { from: 'cr-e11', to: 'cr-g', port: 'gain' }, { from: 'cr-e12', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e1', to: 'kn-g', port: 'gain' }, { from: 'kn-e2', to: 'kn-g', port: 'gain' }, { from: 'kn-e3', to: 'kn-g', port: 'gain' }, { from: 'kn-e4', to: 'kn-g', port: 'gain' }, { from: 'kn-e5', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'n2', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e1', to: 'th-g', port: 'gain' }, { from: 'th-e2', to: 'th-g', port: 'gain' }, { from: 'th-e3', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'th-s' }, { from: 'th-s', to: 'sum' },
    { from: 't1', to: 'te-f' }, { from: 't2', to: 'te-f' }, { from: 't3', to: 'te-f' }, { from: 'te-f', to: 'te-g' }, { from: 'te-e1', to: 'te-g', port: 'gain' }, { from: 'te-e2', to: 'te-g', port: 'gain' }, { from: 'te-g', to: 'te-c' }, { from: 'cl', to: 'te-c', port: 'gain' }, { from: 'te-c', to: 'sum' },
    { from: 'n3', to: 'ri-f' }, { from: 'ri-f', to: 'ri-g' }, { from: 'ri-e', to: 'ri-g', port: 'gain' }, { from: 'ri-g', to: 'ri-l' }, { from: 'lf', to: 'ri-l', port: 'gain' }, { from: 'ri-l', to: 'ri-c' }, { from: 'cl', to: 'ri-c', port: 'gain' }, { from: 'ri-c', to: 'sum' },
    { from: 'st-r', to: 'st', port: 'rate' },
    { from: 'st', to: 'ck-f' }, { from: 'ck-f', to: 'ck-g' }, { from: 'ck-e', to: 'ck-g', port: 'gain' }, { from: 'ck-g', to: 'sum' },
    { from: 'st', to: 'c2-f' }, { from: 'c2-f', to: 'c2-g' }, { from: 'c2-e', to: 'c2-g', port: 'gain' }, { from: 'c2-g', to: 'sum' },
    { from: 'lg-r', to: 'lg' },
    { from: 'n3', to: 'ru-f' }, { from: 'ru-f', to: 'ru-g' }, { from: 'ru-e', to: 'ru-g', port: 'gain' }, { from: 'ru-g', to: 'ru-l' }, { from: 'lf', to: 'ru-l', port: 'gain' }, { from: 'ru-l', to: 'ru-s' }, { from: 'lg', to: 'ru-s', port: 'gain' }, { from: 'ru-s', to: 'sum' },
    { from: 'tone', to: 't>cr-f' }, { from: 't>cr-f', to: 'cr-f', port: 'freq' }, { from: 'tone', to: 't>t1' }, { from: 't>t1', to: 't1', port: 'rate' }, { from: 'tone', to: 't>ck-f' }, { from: 't>ck-f', to: 'ck-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' },
    { from: 'size', to: 's>cr-f' }, { from: 's>cr-f', to: 'cr-f', port: 'freq' }, { from: 'size', to: 's>th-s' }, { from: 's>th-s', to: 'th-s', port: 'gain' }, { from: 'size', to: 's>kn-f' }, { from: 's>kn-f', to: 'kn-f', port: 'freq' }, { from: 'size', to: 's>ck-f' }, { from: 's>ck-f', to: 'ck-f', port: 'freq' }, { from: 'size', to: 's>c2-f' }, { from: 's>c2-f', to: 'c2-f', port: 'freq' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — TREE LANDS': { group: 'TREES', project: 'dino', name: 'A whole tree strikes the ground (thud, branches breaking, leaves settling)', kind: 'perc', dur: 3, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'th-f', type: 'filter', name: 'the thud', ftype: 'lowpass', freq: 175, Q: 0.9 },
    { id: 'th-g', type: 'gain', name: 'the thud', gain: 0 },
    { id: 'th-e1', type: 'env', name: 'the thud', peak: 3.4, attack: 0, decay: 0.6, sustain: 0 },
    { id: 'th-e2', type: 'env', name: 'the thud', peak: 1.1, attack: 0.004, decay: 0.4, sustain: 0, delay: 0.29 },
    { id: 'th-s', type: 'gain', name: 'the thud', gain: 0.45 },
    { id: 'de-f', type: 'filter', name: 'the ground under a great one', ftype: 'lowpass', freq: 88, Q: 0.9 },
    { id: 'de-g', type: 'gain', name: 'the ground under a great one', gain: 0 },
    { id: 'de-e1', type: 'env', name: 'the ground under a great one', peak: 4.2, attack: 0.006, decay: 1.1, sustain: 0 },
    { id: 'de-e2', type: 'env', name: 'the ground under a great one', peak: 1.4, attack: 0.006, decay: 0.7, sustain: 0, delay: 0.29 },
    { id: 'de-s', type: 'gain', name: 'the ground under a great one', gain: 0 },
    { id: 'bo-f', type: 'filter', name: 'the trunk itself', ftype: 'bandpass', freq: 330, Q: 0.7 },
    { id: 'bo-g', type: 'gain', name: 'the trunk itself', gain: 0 },
    { id: 'bo-e1', type: 'env', name: 'the trunk itself', peak: 2.4, attack: 0, decay: 0.26, sustain: 0 },
    { id: 'bo-e2', type: 'env', name: 'the trunk itself', peak: 0.7, attack: 0.003, decay: 0.16, sustain: 0, delay: 0.29 },
    { id: 'bo-s', type: 'gain', name: 'the trunk itself', gain: 0.6 },
    { id: 'sl-f', type: 'filter', name: 'the slap of it', ftype: 'bandpass', freq: 1150, Q: 0.45 },
    { id: 'sl-g', type: 'gain', name: 'the slap of it', gain: 0 },
    { id: 'sl-e', type: 'env', name: 'the slap of it', peak: 1.5, attack: 0, decay: 0.15, sustain: 0 },
    { id: 'b1-f', type: 'filter', name: 'branches', ftype: 'bandpass', freq: 1500, Q: 0.6 },
    { id: 'b1-g', type: 'gain', name: 'branches', gain: 0 },
    { id: 'b1-e1', type: 'env', name: 'branches', peak: 0.9, attack: 0, decay: 0.06, sustain: 0, delay: 0.035 },
    { id: 'b1-e2', type: 'env', name: 'branches', peak: 0.75, attack: 0, decay: 0.06, sustain: 0, delay: 0.14 },
    { id: 'b1-e3', type: 'env', name: 'branches', peak: 0.45, attack: 0, decay: 0.05, sustain: 0, delay: 0.36 },
    { id: 'b1-d', type: 'delay', name: 'branches, how late', time: 0.012, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'b2-f', type: 'filter', name: 'more branches, on a big tree', ftype: 'bandpass', freq: 1050, Q: 0.55 },
    { id: 'b2-g', type: 'gain', name: 'more branches, on a big tree', gain: 0 },
    { id: 'b2-e1', type: 'env', name: 'more branches, on a big tree', peak: 1.4, attack: 0, decay: 0.09, sustain: 0, delay: 0.07 },
    { id: 'b2-e2', type: 'env', name: 'more branches, on a big tree', peak: 1.1, attack: 0, decay: 0.08, sustain: 0, delay: 0.2 },
    { id: 'b2-e3', type: 'env', name: 'more branches, on a big tree', peak: 1.2, attack: 0, decay: 0.09, sustain: 0, delay: 0.27 },
    { id: 'b2-e4', type: 'env', name: 'more branches, on a big tree', peak: 0.8, attack: 0, decay: 0.07, sustain: 0, delay: 0.45 },
    { id: 'b2-e5', type: 'env', name: 'more branches, on a big tree', peak: 0.6, attack: 0, decay: 0.07, sustain: 0, delay: 0.6 },
    { id: 'b2-e6', type: 'env', name: 'more branches, on a big tree', peak: 0.45, attack: 0, decay: 0.06, sustain: 0, delay: 0.83 },
    { id: 'b2-s', type: 'gain', name: 'more branches, on a big tree', gain: 0 },
    { id: 'b2-d', type: 'delay', name: 'more branches, on a big tree, how late', time: 0.02, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'lf', type: 'noise', name: 'leaves', freq: 90, steps: 1, loopLen: 1, rate: 1, level: 0.45 },
    { id: 'lg', type: 'noise', name: 'leaves', freq: 31, steps: 1, loopLen: 1.3, rate: 1, level: 0.5 },
    { id: 'cw-f', type: 'filter', name: 'the crown crushed', ftype: 'bandpass', freq: 2050, Q: 0.4 },
    { id: 'cw-g', type: 'gain', name: 'the crown crushed', gain: 0 },
    { id: 'cw-e', type: 'env', name: 'the crown crushed', peak: 1.15, attack: 0.012, decay: 1.45, sustain: 0 },
    { id: 'cw-l', type: 'gain', name: 'the crown crushed', gain: 0.65 },
    { id: 'cw-s', type: 'gain', name: 'the crown crushed', gain: 0.3 },
    { id: 'se-f', type: 'filter', name: 'leaves and twigs settling', ftype: 'bandpass', freq: 3000, Q: 0.5 },
    { id: 'se-g', type: 'gain', name: 'leaves and twigs settling', gain: 0 },
    { id: 'se-e', type: 'env', name: 'leaves and twigs settling', peak: 2.2, attack: 0.12, decay: 2.6, sustain: 0, floor: 0.11, delay: 0.1 },
    { id: 'se-a', type: 'gain', name: 'leaves and twigs settling', gain: 0.12 },
    { id: 'se-b', type: 'gain', name: 'leaves and twigs settling', gain: 0.25 },
    { id: 'se-s', type: 'gain', name: 'leaves and twigs settling', gain: 0.4 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.08 },
    { id: 't>sl-f', type: 'math', name: 'tone moves it', mul: 260 },
    { id: 't>bo-f', type: 'math', name: 'tone moves it', mul: 50 },
    { id: 't>b1-d', type: 'math', name: 'tone moves it', mul: 0.012 },
    { id: 't>b2-d', type: 'math', name: 'tone moves it', mul: -0.02 },
    { id: 'size', type: 'value', name: 'size', value: 0.5 },
    { id: 's>th-f', type: 'math', name: 'size moves it', mul: -85 },
    { id: 's>th-s', type: 'math', name: 'size moves it', mul: 1 },
    { id: 's>de-s', type: 'math', name: 'size moves it', mul: 0.9 },
    { id: 's>bo-f', type: 'math', name: 'size moves it', mul: -170 },
    { id: 's>bo-s', type: 'math', name: 'size moves it', mul: 0.8 },
    { id: 's>sl-f', type: 'math', name: 'size moves it', mul: -500 },
    { id: 's>b2-s', type: 'math', name: 'size moves it', mul: 1.1 },
    { id: 's>cw-s', type: 'math', name: 'size moves it', mul: 0.8 },
    { id: 's>cw-f', type: 'math', name: 'size moves it', mul: -900 },
    { id: 's>se-s', type: 'math', name: 'size moves it', mul: 0.75 },
    { id: 's>se-f', type: 'math', name: 'size moves it', mul: -600 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 6000, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.14 },
    { id: 'out', type: 'out', name: 'output', gain: 0.66 },
  ], cables: [
    { from: 'n', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e1', to: 'th-g', port: 'gain' }, { from: 'th-e2', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'th-s' }, { from: 'th-s', to: 'sum' },
    { from: 'n2', to: 'de-f' }, { from: 'de-f', to: 'de-g' }, { from: 'de-e1', to: 'de-g', port: 'gain' }, { from: 'de-e2', to: 'de-g', port: 'gain' }, { from: 'de-g', to: 'de-s' }, { from: 'de-s', to: 'sum' },
    { from: 'n2', to: 'bo-f' }, { from: 'bo-f', to: 'bo-g' }, { from: 'bo-e1', to: 'bo-g', port: 'gain' }, { from: 'bo-e2', to: 'bo-g', port: 'gain' }, { from: 'bo-g', to: 'bo-s' }, { from: 'bo-s', to: 'sum' },
    { from: 'n', to: 'sl-f' }, { from: 'sl-f', to: 'sl-g' }, { from: 'sl-e', to: 'sl-g', port: 'gain' }, { from: 'sl-g', to: 'sum' },
    { from: 'n2', to: 'b1-f' }, { from: 'b1-f', to: 'b1-g' }, { from: 'b1-e1', to: 'b1-g', port: 'gain' }, { from: 'b1-e2', to: 'b1-g', port: 'gain' }, { from: 'b1-e3', to: 'b1-g', port: 'gain' }, { from: 'b1-g', to: 'b1-d' }, { from: 'b1-d', to: 'sum' },
    { from: 'n3', to: 'b2-f' }, { from: 'b2-f', to: 'b2-g' }, { from: 'b2-e1', to: 'b2-g', port: 'gain' }, { from: 'b2-e2', to: 'b2-g', port: 'gain' }, { from: 'b2-e3', to: 'b2-g', port: 'gain' }, { from: 'b2-e4', to: 'b2-g', port: 'gain' }, { from: 'b2-e5', to: 'b2-g', port: 'gain' }, { from: 'b2-e6', to: 'b2-g', port: 'gain' }, { from: 'b2-g', to: 'b2-s' }, { from: 'b2-s', to: 'b2-d' }, { from: 'b2-d', to: 'sum' },
    { from: 'n3', to: 'cw-f' }, { from: 'cw-f', to: 'cw-g' }, { from: 'cw-e', to: 'cw-g', port: 'gain' }, { from: 'cw-g', to: 'cw-l' }, { from: 'lf', to: 'cw-l', port: 'gain' }, { from: 'cw-l', to: 'cw-s' }, { from: 'cw-s', to: 'sum' },
    { from: 'n', to: 'se-f' }, { from: 'se-f', to: 'se-g' }, { from: 'se-e', to: 'se-g', port: 'gain' }, { from: 'se-g', to: 'se-a' }, { from: 'lf', to: 'se-a', port: 'gain' }, { from: 'se-a', to: 'se-b' }, { from: 'lg', to: 'se-b', port: 'gain' }, { from: 'se-b', to: 'se-s' }, { from: 'se-s', to: 'sum' },
    { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' }, { from: 'tone', to: 't>sl-f' }, { from: 't>sl-f', to: 'sl-f', port: 'freq' }, { from: 'tone', to: 't>bo-f' }, { from: 't>bo-f', to: 'bo-f', port: 'freq' }, { from: 'tone', to: 't>b1-d' }, { from: 't>b1-d', to: 'b1-d', port: 'time' }, { from: 'tone', to: 't>b2-d' }, { from: 't>b2-d', to: 'b2-d', port: 'time' },
    { from: 'size', to: 's>th-f' }, { from: 's>th-f', to: 'th-f', port: 'freq' }, { from: 'size', to: 's>th-s' }, { from: 's>th-s', to: 'th-s', port: 'gain' }, { from: 'size', to: 's>de-s' }, { from: 's>de-s', to: 'de-s', port: 'gain' }, { from: 'size', to: 's>bo-f' }, { from: 's>bo-f', to: 'bo-f', port: 'freq' }, { from: 'size', to: 's>bo-s' }, { from: 's>bo-s', to: 'bo-s', port: 'gain' }, { from: 'size', to: 's>sl-f' }, { from: 's>sl-f', to: 'sl-f', port: 'freq' }, { from: 'size', to: 's>b2-s' }, { from: 's>b2-s', to: 'b2-s', port: 'gain' }, { from: 'size', to: 's>cw-s' }, { from: 's>cw-s', to: 'cw-s', port: 'gain' }, { from: 'size', to: 's>cw-f' }, { from: 's>cw-f', to: 'cw-f', port: 'freq' }, { from: 'size', to: 's>se-s' }, { from: 's>se-s', to: 'se-s', port: 'gain' }, { from: 'size', to: 's>se-f' }, { from: 's>se-f', to: 'se-f', port: 'freq' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — STRIKE STONE': { group: 'STONES', project: 'dino', name: 'Stone axe on a boulder (one swing)', kind: 'perc', dur: 0.3, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'cr-f', type: 'filter', name: 'crack', ftype: 'bandpass', freq: 2700, Q: 0.5 },
    { id: 'cr-g', type: 'gain', name: 'crack', gain: 0 },
    { id: 'cr-e', type: 'env', name: 'crack', peak: 1.7, attack: 0, decay: 0.03, sustain: 0 },
    { id: 'r1-f', type: 'filter', name: 'its first repeat', ftype: 'bandpass', freq: 4200, Q: 0.6 },
    { id: 'r1-g', type: 'gain', name: 'its first repeat', gain: 0 },
    { id: 'r1-e', type: 'env', name: 'its first repeat', peak: 0.9, attack: 0, decay: 0.02, sustain: 0 },
    { id: 'r1-d', type: 'delay', name: 'its first repeat, how late', time: 0.0042, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'r2-f', type: 'filter', name: 'its second repeat', ftype: 'bandpass', freq: 1900, Q: 0.6 },
    { id: 'r2-g', type: 'gain', name: 'its second repeat', gain: 0 },
    { id: 'r2-e', type: 'env', name: 'its second repeat', peak: 0.6, attack: 0, decay: 0.024, sustain: 0 },
    { id: 'r2-d', type: 'delay', name: 'its second repeat, how late', time: 0.0095, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'kn-f', type: 'filter', name: 'the dull of the stone', ftype: 'bandpass', freq: 760, Q: 0.8 },
    { id: 'kn-g', type: 'gain', name: 'the dull of the stone', gain: 0 },
    { id: 'kn-e', type: 'env', name: 'the dull of the stone', peak: 1.6, attack: 0, decay: 0.05, sustain: 0 },
    { id: 'th-f', type: 'filter', name: 'the weight of the swing', ftype: 'lowpass', freq: 190, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'the weight of the swing', gain: 0 },
    { id: 'th-e', type: 'env', name: 'the weight of the swing', peak: 2, attack: 0, decay: 0.18, sustain: 0 },
    { id: 'ga', type: 'noise', name: 'grit', freq: 173, steps: 1, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'gb', type: 'noise', name: 'grit', freq: 89, steps: 1, loopLen: 1, rate: 1, level: 1 },
    { id: 'gr-f', type: 'filter', name: 'grit falling', ftype: 'bandpass', freq: 3800, Q: 0.6 },
    { id: 'gr-g', type: 'gain', name: 'grit falling', gain: 0 },
    { id: 'gr-e', type: 'env', name: 'grit falling', peak: 0.42, attack: 0.006, decay: 0.3, sustain: 0, floor: 0.00084, delay: 0.018 },
    { id: 'gr-a', type: 'gain', name: 'grit falling', gain: 0.35 },
    { id: 'gr-b', type: 'gain', name: 'grit falling', gain: 0.4 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>cr-f', type: 'math', name: 'tone moves it', mul: 650 },
    { id: 't>kn-f', type: 'math', name: 'tone moves it', mul: 170 },
    { id: 't>th-f', type: 'math', name: 'tone moves it', mul: 30 },
    { id: 't>r1-d', type: 'math', name: 'tone moves it', mul: 0.0014 },
    { id: 't>r2-d', type: 'math', name: 'tone moves it', mul: -0.0035 },
    { id: 't>gr-f', type: 'math', name: 'tone moves it', mul: 700 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: -0.45 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 9000, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.1 },
    { id: 'out', type: 'out', name: 'output', gain: 0.5 },
  ], cables: [
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 'n2', to: 'r1-f' }, { from: 'r1-f', to: 'r1-g' }, { from: 'r1-e', to: 'r1-g', port: 'gain' }, { from: 'r1-g', to: 'r1-d' }, { from: 'r1-d', to: 'sum' },
    { from: 'n', to: 'r2-f' }, { from: 'r2-f', to: 'r2-g' }, { from: 'r2-e', to: 'r2-g', port: 'gain' }, { from: 'r2-g', to: 'r2-d' }, { from: 'r2-d', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'n3', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'sum' },
    { from: 'n2', to: 'gr-f' }, { from: 'gr-f', to: 'gr-g' }, { from: 'gr-e', to: 'gr-g', port: 'gain' }, { from: 'gr-g', to: 'gr-a' }, { from: 'ga', to: 'gr-a', port: 'gain' }, { from: 'gr-a', to: 'gr-b' }, { from: 'gb', to: 'gr-b', port: 'gain' }, { from: 'gr-b', to: 'sum' },
    { from: 'tone', to: 't>cr-f' }, { from: 't>cr-f', to: 'cr-f', port: 'freq' }, { from: 'tone', to: 't>kn-f' }, { from: 't>kn-f', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't>th-f' }, { from: 't>th-f', to: 'th-f', port: 'freq' }, { from: 'tone', to: 't>r1-d' }, { from: 't>r1-d', to: 'r1-d', port: 'time' }, { from: 'tone', to: 't>r2-d' }, { from: 't>r2-d', to: 'r2-d', port: 'time' }, { from: 'tone', to: 't>gr-f' }, { from: 't>gr-f', to: 'gr-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — STONE SPLITS': { group: 'STONES', project: 'dino', name: 'A boulder breaks apart (a deep crack, the pieces knocking to rest)', kind: 'perc', dur: 2.1, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'cr-f', type: 'filter', name: 'crack', ftype: 'bandpass', freq: 2000, Q: 0.45 },
    { id: 'cr-g', type: 'gain', name: 'crack', gain: 0 },
    { id: 'cr-e1', type: 'env', name: 'crack', peak: 1.9, attack: 0, decay: 0.07, sustain: 0 },
    { id: 'cr-e2', type: 'env', name: 'crack', peak: 1.1, attack: 0, decay: 0.04, sustain: 0, delay: 0.007 },
    { id: 'cr-e3', type: 'env', name: 'crack', peak: 0.9, attack: 0, decay: 0.045, sustain: 0, delay: 0.019 },
    { id: 'cr-e4', type: 'env', name: 'crack', peak: 0.6, attack: 0, decay: 0.05, sustain: 0, delay: 0.036 },
    { id: 'bo-f', type: 'filter', name: 'the stone gives', ftype: 'bandpass', freq: 480, Q: 0.6 },
    { id: 'bo-g', type: 'gain', name: 'the stone gives', gain: 0 },
    { id: 'bo-e', type: 'env', name: 'the stone gives', peak: 2.4, attack: 0, decay: 0.24, sustain: 0 },
    { id: 'bo-s', type: 'gain', name: 'the stone gives', gain: 0.7 },
    { id: 'th-f', type: 'filter', name: 'deep in it', ftype: 'lowpass', freq: 140, Q: 0.9 },
    { id: 'th-g', type: 'gain', name: 'deep in it', gain: 0 },
    { id: 'th-e1', type: 'env', name: 'deep in it', peak: 3.4, attack: 0, decay: 0.42, sustain: 0 },
    { id: 'th-e2', type: 'env', name: 'deep in it', peak: 1.2, attack: 0.002, decay: 0.2, sustain: 0, delay: 0.36 },
    { id: 'th-e3', type: 'env', name: 'deep in it', peak: 0.8, attack: 0.002, decay: 0.18, sustain: 0, delay: 0.86 },
    { id: 'th-s', type: 'gain', name: 'deep in it', gain: 0.6 },
    { id: 'k1-f', type: 'filter', name: 'big pieces knock', ftype: 'bandpass', freq: 520, Q: 0.8 },
    { id: 'k1-g', type: 'gain', name: 'big pieces knock', gain: 0 },
    { id: 'k1-e1', type: 'env', name: 'big pieces knock', peak: 2.1, attack: 0, decay: 0.08, sustain: 0, delay: 0.28 },
    { id: 'k1-e2', type: 'env', name: 'big pieces knock', peak: 1.7, attack: 0, decay: 0.08, sustain: 0, delay: 0.47 },
    { id: 'k1-e3', type: 'env', name: 'big pieces knock', peak: 1.6, attack: 0, decay: 0.075, sustain: 0, delay: 0.8 },
    { id: 'k1-e4', type: 'env', name: 'big pieces knock', peak: 0.8, attack: 0, decay: 0.07, sustain: 0, delay: 1.3 },
    { id: 'k1-d', type: 'delay', name: 'big pieces knock, how late', time: 0.05, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'k2-f', type: 'filter', name: 'small pieces knock', ftype: 'bandpass', freq: 1350, Q: 0.7 },
    { id: 'k2-g', type: 'gain', name: 'small pieces knock', gain: 0 },
    { id: 'k2-e1', type: 'env', name: 'small pieces knock', peak: 0.95, attack: 0, decay: 0.05, sustain: 0, delay: 0.3 },
    { id: 'k2-e2', type: 'env', name: 'small pieces knock', peak: 1, attack: 0, decay: 0.045, sustain: 0, delay: 0.39 },
    { id: 'k2-e3', type: 'env', name: 'small pieces knock', peak: 0.8, attack: 0, decay: 0.045, sustain: 0, delay: 0.6 },
    { id: 'k2-e4', type: 'env', name: 'small pieces knock', peak: 0.7, attack: 0, decay: 0.04, sustain: 0, delay: 0.72 },
    { id: 'k2-e5', type: 'env', name: 'small pieces knock', peak: 0.65, attack: 0, decay: 0.045, sustain: 0, delay: 0.99 },
    { id: 'k2-e6', type: 'env', name: 'small pieces knock', peak: 0.42, attack: 0, decay: 0.04, sustain: 0, delay: 1.12 },
    { id: 'k2-e7', type: 'env', name: 'small pieces knock', peak: 0.32, attack: 0, decay: 0.04, sustain: 0, delay: 1.5 },
    { id: 'k2-d', type: 'delay', name: 'small pieces knock, how late', time: 0.05, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'ga', type: 'noise', name: 'grit', freq: 113, steps: 1, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'gb', type: 'noise', name: 'grit', freq: 37, steps: 1, loopLen: 1, rate: 1, level: 1 },
    { id: 'gr-f', type: 'filter', name: 'grit and chips', ftype: 'bandpass', freq: 3300, Q: 0.55 },
    { id: 'gr-g', type: 'gain', name: 'grit and chips', gain: 0 },
    { id: 'gr-e', type: 'env', name: 'grit and chips', peak: 1.2, attack: 0.01, decay: 1.8, sustain: 0, floor: 0.0072, delay: 0.02 },
    { id: 'gr-a', type: 'gain', name: 'grit and chips', gain: 0.12 },
    { id: 'gr-b', type: 'gain', name: 'grit and chips', gain: 0.22 },
    { id: 'ro-f', type: 'filter', name: 'pieces grinding over', ftype: 'bandpass', freq: 620, Q: 0.5 },
    { id: 'ro-g', type: 'gain', name: 'pieces grinding over', gain: 0 },
    { id: 'ro-e', type: 'env', name: 'pieces grinding over', peak: 1, attack: 0.12, decay: 1.5, sustain: 0, floor: 0.012, delay: 0.18 },
    { id: 'ro-a', type: 'gain', name: 'pieces grinding over', gain: 0.4 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>cr-f', type: 'math', name: 'tone moves it', mul: 350 },
    { id: 't>k1-f', type: 'math', name: 'tone moves it', mul: 110 },
    { id: 't>k2-f', type: 'math', name: 'tone moves it', mul: 260 },
    { id: 't>k1-d', type: 'math', name: 'tone moves it', mul: 0.045 },
    { id: 't>k2-d', type: 'math', name: 'tone moves it', mul: -0.045 },
    { id: 'size', type: 'value', name: 'size', value: 0.4 },
    { id: 's>cr-f', type: 'math', name: 'size moves it', mul: -800 },
    { id: 's>bo-f', type: 'math', name: 'size moves it', mul: -210 },
    { id: 's>bo-s', type: 'math', name: 'size moves it', mul: 0.7 },
    { id: 's>th-f', type: 'math', name: 'size moves it', mul: -60 },
    { id: 's>th-s', type: 'math', name: 'size moves it', mul: 1.5 },
    { id: 's>k1-f', type: 'math', name: 'size moves it', mul: -280 },
    { id: 's>k2-f', type: 'math', name: 'size moves it', mul: -650 },
    { id: 's>gr-f', type: 'math', name: 'size moves it', mul: -900 },
    { id: 's>ro-f', type: 'math', name: 'size moves it', mul: -200 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 8000, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.13 },
    { id: 'out', type: 'out', name: 'output', gain: 0.45 },
  ], cables: [
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e1', to: 'cr-g', port: 'gain' }, { from: 'cr-e2', to: 'cr-g', port: 'gain' }, { from: 'cr-e3', to: 'cr-g', port: 'gain' }, { from: 'cr-e4', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 'n2', to: 'bo-f' }, { from: 'bo-f', to: 'bo-g' }, { from: 'bo-e', to: 'bo-g', port: 'gain' }, { from: 'bo-g', to: 'bo-s' }, { from: 'bo-s', to: 'sum' },
    { from: 'n', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e1', to: 'th-g', port: 'gain' }, { from: 'th-e2', to: 'th-g', port: 'gain' }, { from: 'th-e3', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'th-s' }, { from: 'th-s', to: 'sum' },
    { from: 'n3', to: 'k1-f' }, { from: 'k1-f', to: 'k1-g' }, { from: 'k1-e1', to: 'k1-g', port: 'gain' }, { from: 'k1-e2', to: 'k1-g', port: 'gain' }, { from: 'k1-e3', to: 'k1-g', port: 'gain' }, { from: 'k1-e4', to: 'k1-g', port: 'gain' }, { from: 'k1-g', to: 'k1-d' }, { from: 'k1-d', to: 'sum' },
    { from: 'n2', to: 'k2-f' }, { from: 'k2-f', to: 'k2-g' }, { from: 'k2-e1', to: 'k2-g', port: 'gain' }, { from: 'k2-e2', to: 'k2-g', port: 'gain' }, { from: 'k2-e3', to: 'k2-g', port: 'gain' }, { from: 'k2-e4', to: 'k2-g', port: 'gain' }, { from: 'k2-e5', to: 'k2-g', port: 'gain' }, { from: 'k2-e6', to: 'k2-g', port: 'gain' }, { from: 'k2-e7', to: 'k2-g', port: 'gain' }, { from: 'k2-g', to: 'k2-d' }, { from: 'k2-d', to: 'sum' },
    { from: 'n', to: 'gr-f' }, { from: 'gr-f', to: 'gr-g' }, { from: 'gr-e', to: 'gr-g', port: 'gain' }, { from: 'gr-g', to: 'gr-a' }, { from: 'ga', to: 'gr-a', port: 'gain' }, { from: 'gr-a', to: 'gr-b' }, { from: 'gb', to: 'gr-b', port: 'gain' }, { from: 'gr-b', to: 'sum' },
    { from: 'n3', to: 'ro-f' }, { from: 'ro-f', to: 'ro-g' }, { from: 'ro-e', to: 'ro-g', port: 'gain' }, { from: 'ro-g', to: 'ro-a' }, { from: 'gb', to: 'ro-a', port: 'gain' }, { from: 'ro-a', to: 'sum' },
    { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>cr-f' }, { from: 't>cr-f', to: 'cr-f', port: 'freq' }, { from: 'tone', to: 't>k1-f' }, { from: 't>k1-f', to: 'k1-f', port: 'freq' }, { from: 'tone', to: 't>k2-f' }, { from: 't>k2-f', to: 'k2-f', port: 'freq' }, { from: 'tone', to: 't>k1-d' }, { from: 't>k1-d', to: 'k1-d', port: 'time' }, { from: 'tone', to: 't>k2-d' }, { from: 't>k2-d', to: 'k2-d', port: 'time' },
    { from: 'size', to: 's>cr-f' }, { from: 's>cr-f', to: 'cr-f', port: 'freq' }, { from: 'size', to: 's>bo-f' }, { from: 's>bo-f', to: 'bo-f', port: 'freq' }, { from: 'size', to: 's>bo-s' }, { from: 's>bo-s', to: 'bo-s', port: 'gain' }, { from: 'size', to: 's>th-f' }, { from: 's>th-f', to: 'th-f', port: 'freq' }, { from: 'size', to: 's>th-s' }, { from: 's>th-s', to: 'th-s', port: 'gain' }, { from: 'size', to: 's>k1-f' }, { from: 's>k1-f', to: 'k1-f', port: 'freq' }, { from: 'size', to: 's>k2-f' }, { from: 's>k2-f', to: 'k2-f', port: 'freq' }, { from: 'size', to: 's>gr-f' }, { from: 's>gr-f', to: 'gr-f', port: 'freq' }, { from: 'size', to: 's>ro-f' }, { from: 's>ro-f', to: 'ro-f', port: 'freq' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — BERRIES PICKED': { group: 'FOOD AND WATER', project: 'dino', name: 'A hand through a leafy bush, taking bunches', kind: 'perc', dur: 0.9, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'lf', type: 'noise', name: 'leaves', freq: 71, steps: 1, loopLen: 1, rate: 1, level: 0.4 },
    { id: 'lg', type: 'noise', name: 'leaves', freq: 19, steps: 1, loopLen: 1.3, rate: 1, level: 0.35 },
    { id: 'ru-f', type: 'filter', name: 'rustle', ftype: 'bandpass', freq: 2300, Q: 0.45 },
    { id: 'ru-g', type: 'gain', name: 'rustle', gain: 0 },
    { id: 'ru-e1', type: 'env', name: 'rustle', peak: 0.3, attack: 0.012, decay: 0.32, sustain: 0, floor: 0.0036 },
    { id: 'ru-e2', type: 'env', name: 'rustle', peak: 0.34, attack: 0.07, decay: 0.34, sustain: 0, floor: 0.0041, delay: 0.18 },
    { id: 'ru-e3', type: 'env', name: 'rustle', peak: 0.28, attack: 0.08, decay: 0.34, sustain: 0, floor: 0.0034, delay: 0.42 },
    { id: 'ru-a', type: 'gain', name: 'rustle', gain: 0.6 },
    { id: 'ru-b', type: 'gain', name: 'rustle', gain: 0.7 },
    { id: 'br-f', type: 'filter', name: 'the branch moved', ftype: 'bandpass', freq: 520, Q: 0.7 },
    { id: 'br-g', type: 'gain', name: 'the branch moved', gain: 0 },
    { id: 'br-e1', type: 'env', name: 'the branch moved', peak: 0.35, attack: 0.004, decay: 0.12, sustain: 0 },
    { id: 'br-e2', type: 'env', name: 'the branch moved', peak: 0.22, attack: 0.01, decay: 0.12, sustain: 0, delay: 0.42 },
    { id: 'pl-f', type: 'filter', name: 'plucks', ftype: 'bandpass', freq: 1250, Q: 1 },
    { id: 'pl-g', type: 'gain', name: 'plucks', gain: 0 },
    { id: 'pl-e1', type: 'env', name: 'plucks', peak: 0.42, attack: 0, decay: 0.034, sustain: 0, delay: 0.13 },
    { id: 'pl-e2', type: 'env', name: 'plucks', peak: 0.3, attack: 0, decay: 0.03, sustain: 0, delay: 0.29 },
    { id: 'pl-e3', type: 'env', name: 'plucks', peak: 0.45, attack: 0, decay: 0.034, sustain: 0, delay: 0.46 },
    { id: 'pl-e4', type: 'env', name: 'plucks', peak: 0.26, attack: 0, decay: 0.03, sustain: 0, delay: 0.6 },
    { id: 'pl-d', type: 'delay', name: 'plucks, how late', time: 0.03, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>ru-f', type: 'math', name: 'tone moves it', mul: 420 },
    { id: 't>pl-f', type: 'math', name: 'tone moves it', mul: 260 },
    { id: 't>pl-d', type: 'math', name: 'tone moves it', mul: 0.026 },
    { id: 't>lf', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 5500, Q: 0.3 },
    { id: 'air', type: 'send', name: 'air', gain: 0.04 },
    { id: 'out', type: 'out', name: 'output', gain: 0.6 },
  ], cables: [
    { from: 'n', to: 'ru-f' }, { from: 'ru-f', to: 'ru-g' }, { from: 'ru-e1', to: 'ru-g', port: 'gain' }, { from: 'ru-e2', to: 'ru-g', port: 'gain' }, { from: 'ru-e3', to: 'ru-g', port: 'gain' }, { from: 'ru-g', to: 'ru-a' }, { from: 'lf', to: 'ru-a', port: 'gain' }, { from: 'ru-a', to: 'ru-b' }, { from: 'lg', to: 'ru-b', port: 'gain' }, { from: 'ru-b', to: 'sum' },
    { from: 'n2', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e1', to: 'br-g', port: 'gain' }, { from: 'br-e2', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'n2', to: 'pl-f' }, { from: 'pl-f', to: 'pl-g' }, { from: 'pl-e1', to: 'pl-g', port: 'gain' }, { from: 'pl-e2', to: 'pl-g', port: 'gain' }, { from: 'pl-e3', to: 'pl-g', port: 'gain' }, { from: 'pl-e4', to: 'pl-g', port: 'gain' }, { from: 'pl-g', to: 'pl-d' }, { from: 'pl-d', to: 'sum' },
    { from: 'tone', to: 't>ru-f' }, { from: 't>ru-f', to: 'ru-f', port: 'freq' }, { from: 'tone', to: 't>pl-f' }, { from: 't>pl-f', to: 'pl-f', port: 'freq' }, { from: 'tone', to: 't>pl-d' }, { from: 't>pl-d', to: 'pl-d', port: 'time' }, { from: 'tone', to: 't>lf' }, { from: 't>lf', to: 'lf', port: 'rate' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — DRINK': { group: 'FOOD AND WATER', project: 'dino', name: 'Cupped hands into a river, water let fall, two swallows', kind: 'perc', dur: 2.1, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'in', type: 'env', name: 'hands in the water', peak: 1, attack: 0, decay: 1, sustain: 0 },
    { id: 'up', type: 'env', name: 'water let fall', peak: 0.6, attack: 0.07, decay: 1, sustain: 0, floor: 0.006, delay: 0.5 },
    { id: 'wa', type: 'noise', name: 'never evenly', freq: 6.7, steps: 1, loopLen: 1.3, rate: 1, level: 0.4 },
    { id: 'p1', type: 'noise', name: 'each bubble its own pitch', freq: 11.3, steps: 1, loopLen: 1.3, rate: 1, level: 190 },
    { id: 'a1', type: 'noise', name: 'and its own loudness', freq: 11.3, steps: 1, loopLen: 1, rate: 1, level: 0.5 },
    { id: 's1', type: 'osc', name: 'struck and dying away', wave: 'custom', harm: { real: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], imag: [0, 0.9963, 0.4926, 0.3223, 0.2353, 0.1819, 0.1452, 0.1181, 0.0972, 0.0805, 0.0667, 0.0551, 0.0453, 0.0368, 0.0295, 0.0232, 0.0178, 0.013, 0.009, 0.0055, 0.0025] }, freq: 11.3, freqMod: 11.3, level: 0.5 },
    { id: 'u1', type: 'math', name: 'its pitch climbs', mul: -258.5 },
    { id: 'b1', type: 'osc', name: 'bubbles', wave: 'sine', freq: 587.5, freqMod: 1, level: 0.5 },
    { id: 'v1', type: 'gain', name: 'bubbles', gain: 0.45 },
    { id: 'w1', type: 'gain', name: 'some louder', gain: 0.45 },
    { id: 'h1', type: 'gain', name: 'while the hands are wet', gain: 0 },
    { id: 'p2', type: 'noise', name: 'each bubble its own pitch', freq: 17.9, steps: 1, loopLen: 0.7, rate: 1, level: 320 },
    { id: 'a2', type: 'noise', name: 'and its own loudness', freq: 17.9, steps: 1, loopLen: 1, rate: 1, level: 0.5 },
    { id: 's2', type: 'osc', name: 'struck and dying away', wave: 'custom', harm: { real: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], imag: [0, 0.9963, 0.4926, 0.3223, 0.2353, 0.1819, 0.1452, 0.1181, 0.0972, 0.0805, 0.0667, 0.0551, 0.0453, 0.0368, 0.0295, 0.0232, 0.0178, 0.013, 0.009, 0.0055, 0.0025] }, freq: 17.9, freqMod: 17.9, level: 0.5 },
    { id: 'u2', type: 'math', name: 'its pitch climbs', mul: -440 },
    { id: 'b2', type: 'osc', name: 'bubbles', wave: 'sine', freq: 1000, freqMod: 1, level: 0.34 },
    { id: 'v2', type: 'gain', name: 'bubbles', gain: 0.45 },
    { id: 'w2', type: 'gain', name: 'some louder', gain: 0.45 },
    { id: 'h2', type: 'gain', name: 'while the hands are wet', gain: 0 },
    { id: 'p3', type: 'noise', name: 'each bubble its own pitch', freq: 24.7, steps: 1, loopLen: 1, rate: 1, level: 450 },
    { id: 'a3', type: 'noise', name: 'and its own loudness', freq: 24.7, steps: 1, loopLen: 1.3, rate: 1, level: 0.5 },
    { id: 's3', type: 'osc', name: 'struck and dying away', wave: 'custom', harm: { real: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], imag: [0, 0.9963, 0.4926, 0.3223, 0.2353, 0.1819, 0.1452, 0.1181, 0.0972, 0.0805, 0.0667, 0.0551, 0.0453, 0.0368, 0.0295, 0.0232, 0.0178, 0.013, 0.009, 0.0055, 0.0025] }, freq: 24.7, freqMod: 24.7, level: 0.5 },
    { id: 'u3', type: 'math', name: 'its pitch climbs', mul: -632.5 },
    { id: 'b3', type: 'osc', name: 'bubbles', wave: 'sine', freq: 1437.5, freqMod: 1, level: 0.24 },
    { id: 'v3', type: 'gain', name: 'bubbles', gain: 0.45 },
    { id: 'w3', type: 'gain', name: 'some louder', gain: 0.45 },
    { id: 'h3', type: 'gain', name: 'while the hands are wet', gain: 0 },
    { id: 'sl-f', type: 'filter', name: 'the water moved', ftype: 'bandpass', freq: 430, Q: 0.6 },
    { id: 'sl-g', type: 'gain', name: 'the water moved', gain: 0 },
    { id: 'sl-e1', type: 'env', name: 'the water moved', peak: 0.36, attack: 0.004, decay: 0.3, sustain: 0 },
    { id: 'sl-e2', type: 'env', name: 'the water moved', peak: 0.3, attack: 0.08, decay: 0.45, sustain: 0, delay: 0.42 },
    { id: 'si-f', type: 'filter', name: 'the sip', ftype: 'bandpass', freq: 1050, Q: 1 },
    { id: 'si-g', type: 'gain', name: 'the sip', gain: 0 },
    { id: 'si-e', type: 'env', name: 'the sip', peak: 0.2, attack: 0.05, decay: 0.16, sustain: 0, delay: 1.16 },
    { id: 'sw-f', type: 'filter', name: 'two swallows', ftype: 'bandpass', freq: 240, Q: 2.2 },
    { id: 'sw-g', type: 'gain', name: 'two swallows', gain: 0 },
    { id: 'sw-e1', type: 'env', name: 'two swallows', peak: 1.7, attack: 0.012, decay: 0.14, sustain: 0, delay: 1.36 },
    { id: 'sw-e2', type: 'env', name: 'two swallows', peak: 1.35, attack: 0.012, decay: 0.14, sustain: 0, delay: 1.74 },
    { id: 'g1', type: 'env', name: 'the gulp goes up', peak: 330, attack: 0.1, decay: 0.06, sustain: 0, attackCurve: 'lin', delay: 1.36 },
    { id: 'g2', type: 'env', name: 'the gulp goes up', peak: 330, attack: 0.1, decay: 0.06, sustain: 0, attackCurve: 'lin', delay: 1.74 },
    { id: 'gu-f', type: 'filter', name: 'the throat', ftype: 'lowpass', freq: 210, Q: 0.9 },
    { id: 'gu-g', type: 'gain', name: 'the throat', gain: 0 },
    { id: 'gu-e1', type: 'env', name: 'the throat', peak: 0.8, attack: 0.004, decay: 0.09, sustain: 0, delay: 1.35 },
    { id: 'gu-e2', type: 'env', name: 'the throat', peak: 0.65, attack: 0.004, decay: 0.09, sustain: 0, delay: 1.73 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>b1', type: 'math', name: 'tone moves it', mul: 60 },
    { id: 't>b2', type: 'math', name: 'tone moves it', mul: 110 },
    { id: 't>b3', type: 'math', name: 'tone moves it', mul: 150 },
    { id: 't>sw-f', type: 'math', name: 'tone moves it', mul: 35 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 1150, Q: 0 },
    { id: 'top2', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 1500, Q: 0 },
    { id: 'air', type: 'send', name: 'air', gain: 0.02 },
    { id: 'out', type: 'out', name: 'output', gain: 0.33 },
  ], cables: [
    { from: 'wa', to: 's1', port: 'freq' }, { from: 'wa', to: 'p1', port: 'rate' }, { from: 'wa', to: 'a1', port: 'rate' },
    { from: 'p1', to: 'b1', port: 'freq' }, { from: 's1', to: 'u1' }, { from: 'u1', to: 'b1', port: 'freq' }, { from: 'b1', to: 'v1' }, { from: 's1', to: 'v1', port: 'gain' }, { from: 'v1', to: 'w1' }, { from: 'a1', to: 'w1', port: 'gain' }, { from: 'w1', to: 'h1' }, { from: 'in', to: 'h1', port: 'gain' }, { from: 'up', to: 'h1', port: 'gain' }, { from: 'h1', to: 'sum' },
    { from: 'wa', to: 's2', port: 'freq' }, { from: 'wa', to: 'p2', port: 'rate' }, { from: 'wa', to: 'a2', port: 'rate' },
    { from: 'p2', to: 'b2', port: 'freq' }, { from: 's2', to: 'u2' }, { from: 'u2', to: 'b2', port: 'freq' }, { from: 'b2', to: 'v2' }, { from: 's2', to: 'v2', port: 'gain' }, { from: 'v2', to: 'w2' }, { from: 'a2', to: 'w2', port: 'gain' }, { from: 'w2', to: 'h2' }, { from: 'in', to: 'h2', port: 'gain' }, { from: 'up', to: 'h2', port: 'gain' }, { from: 'h2', to: 'sum' },
    { from: 'wa', to: 's3', port: 'freq' }, { from: 'wa', to: 'p3', port: 'rate' }, { from: 'wa', to: 'a3', port: 'rate' },
    { from: 'p3', to: 'b3', port: 'freq' }, { from: 's3', to: 'u3' }, { from: 'u3', to: 'b3', port: 'freq' }, { from: 'b3', to: 'v3' }, { from: 's3', to: 'v3', port: 'gain' }, { from: 'v3', to: 'w3' }, { from: 'a3', to: 'w3', port: 'gain' }, { from: 'w3', to: 'h3' }, { from: 'in', to: 'h3', port: 'gain' }, { from: 'up', to: 'h3', port: 'gain' }, { from: 'h3', to: 'sum' },
    { from: 'n', to: 'sl-f' }, { from: 'sl-f', to: 'sl-g' }, { from: 'sl-e1', to: 'sl-g', port: 'gain' }, { from: 'sl-e2', to: 'sl-g', port: 'gain' }, { from: 'sl-g', to: 'sum' },
    { from: 'n2', to: 'si-f' }, { from: 'si-f', to: 'si-g' }, { from: 'si-e', to: 'si-g', port: 'gain' }, { from: 'si-g', to: 'sum' },
    { from: 'n', to: 'sw-f' }, { from: 'sw-f', to: 'sw-g' }, { from: 'sw-e1', to: 'sw-g', port: 'gain' }, { from: 'sw-e2', to: 'sw-g', port: 'gain' }, { from: 'sw-g', to: 'sum' },
    { from: 'g1', to: 'sw-f', port: 'freq' },
    { from: 'g2', to: 'sw-f', port: 'freq' },
    { from: 'n2', to: 'gu-f' }, { from: 'gu-f', to: 'gu-g' }, { from: 'gu-e1', to: 'gu-g', port: 'gain' }, { from: 'gu-e2', to: 'gu-g', port: 'gain' }, { from: 'gu-g', to: 'sum' },
    { from: 'tone', to: 't>b1' }, { from: 't>b1', to: 'b1', port: 'freq' }, { from: 'tone', to: 't>b2' }, { from: 't>b2', to: 'b2', port: 'freq' }, { from: 'tone', to: 't>b3' }, { from: 't>b3', to: 'b3', port: 'freq' }, { from: 'tone', to: 't>sw-f' }, { from: 't>sw-f', to: 'sw-f', port: 'freq' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'top2' }, { from: 'top2', to: 'air' }, { from: 'top2', to: 'out' },
  ] },
  'DINO — EAT': { group: 'FOOD AND WATER', project: 'dino', name: 'A handful of berries eaten (three soft chews)', kind: 'perc', dur: 0.85, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'ju', type: 'noise', name: 'juice', freq: 97, steps: 1, loopLen: 1, rate: 1, level: 0.5 },
    { id: 'sd', type: 'noise', name: 'seeds', freq: 61, steps: 1, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'se', type: 'noise', name: 'seeds', freq: 43, steps: 1, loopLen: 1, rate: 1, level: 1 },
    { id: 'ch-f', type: 'filter', name: 'soft chews', ftype: 'bandpass', freq: 560, Q: 0.7 },
    { id: 'ch-g', type: 'gain', name: 'soft chews', gain: 0 },
    { id: 'ch-e1', type: 'env', name: 'soft chews', peak: 0.8, attack: 0.012, decay: 0.22, sustain: 0, floor: 0.0064 },
    { id: 'ch-e2', type: 'env', name: 'soft chews', peak: 0.65, attack: 0.03, decay: 0.22, sustain: 0, floor: 0.0052, delay: 0.23 },
    { id: 'ch-e3', type: 'env', name: 'soft chews', peak: 0.5, attack: 0.03, decay: 0.24, sustain: 0, floor: 0.004, delay: 0.48 },
    { id: 'ch-a', type: 'gain', name: 'soft chews', gain: 0.6 },
    { id: 'sq-f', type: 'filter', name: 'the skins', ftype: 'bandpass', freq: 1500, Q: 0.8 },
    { id: 'sq-g', type: 'gain', name: 'the skins', gain: 0 },
    { id: 'sq-e1', type: 'env', name: 'the skins', peak: 0.3, attack: 0.006, decay: 0.07, sustain: 0, delay: 0.012 },
    { id: 'sq-e2', type: 'env', name: 'the skins', peak: 0.26, attack: 0.008, decay: 0.07, sustain: 0, delay: 0.265 },
    { id: 'sq-e3', type: 'env', name: 'the skins', peak: 0.18, attack: 0.008, decay: 0.07, sustain: 0, delay: 0.515 },
    { id: 'cr-f', type: 'filter', name: 'small seeds', ftype: 'bandpass', freq: 1800, Q: 0.8 },
    { id: 'cr-g', type: 'gain', name: 'small seeds', gain: 0 },
    { id: 'cr-e1', type: 'env', name: 'small seeds', peak: 0.5, attack: 0.01, decay: 0.11, sustain: 0, delay: 0.02 },
    { id: 'cr-e2', type: 'env', name: 'small seeds', peak: 0.45, attack: 0.01, decay: 0.11, sustain: 0, delay: 0.28 },
    { id: 'cr-e3', type: 'env', name: 'small seeds', peak: 0.3, attack: 0.01, decay: 0.1, sustain: 0, delay: 0.53 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>ch-f', type: 'math', name: 'tone moves it', mul: 110 },
    { id: 't>sq-f', type: 'math', name: 'tone moves it', mul: 260 },
    { id: 't>sd', type: 'math', name: 'tone moves it', mul: 0.3 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 2800, Q: 0 },
    { id: 'out', type: 'out', name: 'output', gain: 0.5 },
  ], cables: [
    { from: 'n', to: 'ch-f' }, { from: 'ch-f', to: 'ch-g' }, { from: 'ch-e1', to: 'ch-g', port: 'gain' }, { from: 'ch-e2', to: 'ch-g', port: 'gain' }, { from: 'ch-e3', to: 'ch-g', port: 'gain' }, { from: 'ch-g', to: 'ch-a' }, { from: 'ju', to: 'ch-a', port: 'gain' }, { from: 'ch-a', to: 'sum' },
    { from: 'n2', to: 'sq-f' }, { from: 'sq-f', to: 'sq-g' }, { from: 'sq-e1', to: 'sq-g', port: 'gain' }, { from: 'sq-e2', to: 'sq-g', port: 'gain' }, { from: 'sq-e3', to: 'sq-g', port: 'gain' }, { from: 'sq-g', to: 'sum' },
    { from: 'sd', to: 'cr-f' }, { from: 'se', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e1', to: 'cr-g', port: 'gain' }, { from: 'cr-e2', to: 'cr-g', port: 'gain' }, { from: 'cr-e3', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 'tone', to: 't>ch-f' }, { from: 't>ch-f', to: 'ch-f', port: 'freq' }, { from: 'tone', to: 't>sq-f' }, { from: 't>sq-f', to: 'sq-f', port: 'freq' }, { from: 'tone', to: 't>sd' }, { from: 't>sd', to: 'sd', port: 'rate' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  'DINO — TOOL TO HAND': { group: 'TOOLS', project: 'dino', name: 'A tool taken into the hand (cloth, then the handle on the palm)', kind: 'perc', dur: 0.4, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'we', type: 'noise', name: 'the weave', freq: 57, steps: 1, loopLen: 1, rate: 1, level: 0.3 },
    { id: 'cl-f', type: 'filter', name: 'cloth', ftype: 'bandpass', freq: 1300, Q: 0.5 },
    { id: 'cl-g', type: 'gain', name: 'cloth', gain: 0 },
    { id: 'cl-e1', type: 'env', name: 'cloth', peak: 0.42, attack: 0.008, decay: 0.22, sustain: 0, floor: 0.0025 },
    { id: 'cl-e2', type: 'env', name: 'cloth', peak: 0.2, attack: 0.03, decay: 0.16, sustain: 0, floor: 0.0012, delay: 0.16 },
    { id: 'cl-a', type: 'gain', name: 'cloth', gain: 0.7 },
    { id: 'pa-f', type: 'filter', name: 'handle on the palm', ftype: 'bandpass', freq: 780, Q: 0.8 },
    { id: 'pa-g', type: 'gain', name: 'handle on the palm', gain: 0 },
    { id: 'pa-e1', type: 'env', name: 'handle on the palm', peak: 0.7, attack: 0.002, decay: 0.055, sustain: 0, delay: 0.12 },
    { id: 'pa-e2', type: 'env', name: 'handle on the palm', peak: 0.26, attack: 0.002, decay: 0.045, sustain: 0, delay: 0.21 },
    { id: 'wo-f', type: 'filter', name: 'the wood of it', ftype: 'lowpass', freq: 300, Q: 0.8 },
    { id: 'wo-g', type: 'gain', name: 'the wood of it', gain: 0 },
    { id: 'wo-e1', type: 'env', name: 'the wood of it', peak: 1.1, attack: 0.002, decay: 0.09, sustain: 0, delay: 0.12 },
    { id: 'wo-e2', type: 'env', name: 'the wood of it', peak: 0.4, attack: 0.002, decay: 0.07, sustain: 0, delay: 0.21 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>cl-f', type: 'math', name: 'tone moves it', mul: 250 },
    { id: 't>pa-f', type: 'math', name: 'tone moves it', mul: 140 },
    { id: 't>wo-f', type: 'math', name: 'tone moves it', mul: 50 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 5000, Q: 0.3 },
    { id: 'air', type: 'send', name: 'air', gain: 0.03 },
    { id: 'out', type: 'out', name: 'output', gain: 0.62 },
  ], cables: [
    { from: 'n', to: 'cl-f' }, { from: 'cl-f', to: 'cl-g' }, { from: 'cl-e1', to: 'cl-g', port: 'gain' }, { from: 'cl-e2', to: 'cl-g', port: 'gain' }, { from: 'cl-g', to: 'cl-a' }, { from: 'we', to: 'cl-a', port: 'gain' }, { from: 'cl-a', to: 'sum' },
    { from: 'n2', to: 'pa-f' }, { from: 'pa-f', to: 'pa-g' }, { from: 'pa-e1', to: 'pa-g', port: 'gain' }, { from: 'pa-e2', to: 'pa-g', port: 'gain' }, { from: 'pa-g', to: 'sum' },
    { from: 'n', to: 'wo-f' }, { from: 'wo-f', to: 'wo-g' }, { from: 'wo-e1', to: 'wo-g', port: 'gain' }, { from: 'wo-e2', to: 'wo-g', port: 'gain' }, { from: 'wo-g', to: 'sum' },
    { from: 'tone', to: 't>cl-f' }, { from: 't>cl-f', to: 'cl-f', port: 'freq' }, { from: 'tone', to: 't>pa-f' }, { from: 't>pa-f', to: 'pa-f', port: 'freq' }, { from: 'tone', to: 't>wo-f' }, { from: 't>wo-f', to: 'wo-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — THE LIGHT (SLICE 2): the card, the ring, the beam, the bar and the inventory, heard close and from nowhere in particular. More breath
  //  than note: a band of soft noise that moves the way the light does (up as it opens or lifts, down as it shuts), a little shimmer over it (three
  //  thin high notes, each trembling on its own), and under it one or two soft low notes that swell or bend, never struck. All of them share a few
  //  notes (C, G, a D; ANSWER WRONG alone dips from an E to its C), so any two over each other agree. Pi Nebula's relations, made softer: its right-answer chime goes C to G two octaves up,
  //  struck; ANSWER RIGHT goes from C to G an octave lower, breathed. Levels: the loudest tenth of a second is 7 to 14 dB
  //  under a dinosaur's call beside you and well over a footstep: quiet, because a card is opened forty times in an evening.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — CARD OPENS': { group: 'LIGHT', project: 'dino', name: 'The question card draws itself in the air', kind: 'perc', dur: 0.6, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'br-f', type: 'filter', name: 'breath, going up', ftype: 'bandpass', freq: 480, Q: 1, freqEnd: 2800, glide: 0.3 },
    { id: 'br-g', type: 'gain', name: 'breath, going up', gain: 0 },
    { id: 'br-e', type: 'env', name: 'breath, going up', peak: 1.5, attack: 0.17, decay: 0.36, sustain: 0, attackCurve: 'lin', floor: 0.045 },
    { id: 'lo-o', type: 'osc', name: 'soft low note', wave: 'sine', freq: 392, freqMod: 1, level: 1 },
    { id: 'lo-g', type: 'gain', name: 'soft low note', gain: 0 },
    { id: 'lo-e', type: 'env', name: 'soft low note', peak: 0.14, attack: 0.12, decay: 0.4, sustain: 0, attackCurve: 'lin', floor: 0.0017 },
    { id: 'lo-b', type: 'env', name: 'soft low note bends', peak: 131, attack: 0.26, decay: 0.01, sustain: 1, attackCurve: 'lin', release: 0.02, hold: 0.26 },
    { id: 'sh', type: 'gain', name: 'shimmer', gain: 0.3 },
    { id: 'x1-r', type: 'noise', name: 'trembling', freq: 19, steps: 1, loopLen: 1, rate: 1, level: 0.95 },
    { id: 'x1-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x1-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 2093, level: 1 },
    { id: 'x1-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x1-e', type: 'env', name: 'shimmer', peak: 0.5, attack: 0.16, decay: 0.4, sustain: 0, attackCurve: 'lin', floor: 0.006, delay: 0.08 },
    { id: 'x1-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x2-r', type: 'noise', name: 'trembling', freq: 23, steps: 1, loopLen: 1.3, rate: 1, level: 0.95 },
    { id: 'x2-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x2-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 3136, level: 1 },
    { id: 'x2-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x2-e', type: 'env', name: 'shimmer', peak: 0.4, attack: 0.16, decay: 0.4, sustain: 0, attackCurve: 'lin', floor: 0.0048, delay: 0.11 },
    { id: 'x2-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x3-r', type: 'noise', name: 'trembling', freq: 31, steps: 1, loopLen: 0.7, rate: 1, level: 0.95 },
    { id: 'x3-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x3-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 4186, level: 1 },
    { id: 'x3-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x3-e', type: 'env', name: 'shimmer', peak: 0.275, attack: 0.16, decay: 0.4, sustain: 0, attackCurve: 'lin', floor: 0.0033, delay: 0.14 },
    { id: 'x3-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7500, Q: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.121 },
  ], cables: [
    { from: 'n', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'lo-o', to: 'lo-g' }, { from: 'lo-e', to: 'lo-g', port: 'gain' }, { from: 'lo-b', to: 'lo-o', port: 'freq' }, { from: 'lo-g', to: 'sum' },
    { from: 'sh', to: 'sum' },
    { from: 'x1-r', to: 'x1-l' },
    { from: 'x1-o', to: 'x1-g' }, { from: 'x1-e', to: 'x1-g', port: 'gain' }, { from: 'x1-g', to: 'x1-t' }, { from: 'x1-l', to: 'x1-t', port: 'gain' }, { from: 'x1-t', to: 'sh' },
    { from: 'x2-r', to: 'x2-l' },
    { from: 'x2-o', to: 'x2-g' }, { from: 'x2-e', to: 'x2-g', port: 'gain' }, { from: 'x2-g', to: 'x2-t' }, { from: 'x2-l', to: 'x2-t', port: 'gain' }, { from: 'x2-t', to: 'sh' },
    { from: 'x3-r', to: 'x3-l' },
    { from: 'x3-o', to: 'x3-g' }, { from: 'x3-e', to: 'x3-g', port: 'gain' }, { from: 'x3-g', to: 'x3-t' }, { from: 'x3-l', to: 'x3-t', port: 'gain' }, { from: 'x3-t', to: 'sh' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  'DINO — CARD SHUTS': { group: 'LIGHT', project: 'dino', name: 'The question card folds away', kind: 'perc', dur: 0.4, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'br-f', type: 'filter', name: 'breath, going down', ftype: 'bandpass', freq: 2600, Q: 1, freqEnd: 460, glide: 0.25 },
    { id: 'br-g', type: 'gain', name: 'breath, going down', gain: 0 },
    { id: 'br-e', type: 'env', name: 'breath, going down', peak: 1.5, attack: 0.03, decay: 0.3, sustain: 0, attackCurve: 'lin', floor: 0.045 },
    { id: 'lo-o', type: 'osc', name: 'soft low note', wave: 'sine', freq: 523.25, freqMod: 1, level: 1 },
    { id: 'lo-g', type: 'gain', name: 'soft low note', gain: 0 },
    { id: 'lo-e', type: 'env', name: 'soft low note', peak: 0.16, attack: 0.03, decay: 0.32, sustain: 0, attackCurve: 'lin', floor: 0.0019 },
    { id: 'lo-b', type: 'env', name: 'soft low note bends', peak: -131, attack: 0.2, decay: 0.15, sustain: 0, attackCurve: 'lin' },
    { id: 'sh', type: 'gain', name: 'shimmer', gain: 0.28 },
    { id: 'x1-r', type: 'noise', name: 'trembling', freq: 19, steps: 1, loopLen: 1, rate: 1, level: 0.95 },
    { id: 'x1-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x1-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 2093, level: 1 },
    { id: 'x1-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x1-e', type: 'env', name: 'shimmer', peak: 0.5, attack: 0.02, decay: 0.26, sustain: 0, attackCurve: 'lin', floor: 0.006 },
    { id: 'x1-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x2-r', type: 'noise', name: 'trembling', freq: 23, steps: 1, loopLen: 1.3, rate: 1, level: 0.95 },
    { id: 'x2-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x2-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 3136, level: 1 },
    { id: 'x2-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x2-e', type: 'env', name: 'shimmer', peak: 0.4, attack: 0.02, decay: 0.26, sustain: 0, attackCurve: 'lin', floor: 0.0048, delay: 0.03 },
    { id: 'x2-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 6500, Q: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.091 },
  ], cables: [
    { from: 'n', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'lo-o', to: 'lo-g' }, { from: 'lo-e', to: 'lo-g', port: 'gain' }, { from: 'lo-b', to: 'lo-o', port: 'freq' }, { from: 'lo-g', to: 'sum' },
    { from: 'sh', to: 'sum' },
    { from: 'x1-r', to: 'x1-l' },
    { from: 'x1-o', to: 'x1-g' }, { from: 'x1-e', to: 'x1-g', port: 'gain' }, { from: 'x1-g', to: 'x1-t' }, { from: 'x1-l', to: 'x1-t', port: 'gain' }, { from: 'x1-t', to: 'sh' },
    { from: 'x2-r', to: 'x2-l' },
    { from: 'x2-o', to: 'x2-g' }, { from: 'x2-e', to: 'x2-g', port: 'gain' }, { from: 'x2-g', to: 'x2-t' }, { from: 'x2-l', to: 'x2-t', port: 'gain' }, { from: 'x2-t', to: 'sh' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  'DINO — HELP OPENS': { group: 'LIGHT', project: 'dino', name: 'Help unfolds under the card', kind: 'perc', dur: 0.5, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'br-f', type: 'filter', name: 'breath, going up', ftype: 'bandpass', freq: 800, Q: 1.2, freqEnd: 2700, glide: 0.24 },
    { id: 'br-g', type: 'gain', name: 'breath, going up', gain: 0 },
    { id: 'br-e', type: 'env', name: 'breath, going up', peak: 1.3, attack: 0.12, decay: 0.3, sustain: 0, attackCurve: 'lin', floor: 0.039 },
    { id: 'lo-o', type: 'osc', name: 'soft low note', wave: 'sine', freq: 587.33, freqMod: 1, level: 1 },
    { id: 'lo-g', type: 'gain', name: 'soft low note', gain: 0 },
    { id: 'lo-e', type: 'env', name: 'soft low note', peak: 0.11, attack: 0.09, decay: 0.32, sustain: 0, attackCurve: 'lin', floor: 0.0013 },
    { id: 'lo-b', type: 'env', name: 'soft low note bends', peak: 196.7, attack: 0.2, decay: 0.01, sustain: 1, attackCurve: 'lin', release: 0.02, hold: 0.21 },
    { id: 'sh', type: 'gain', name: 'shimmer', gain: 0.28 },
    { id: 'x1-r', type: 'noise', name: 'trembling', freq: 19, steps: 1, loopLen: 1, rate: 1, level: 0.95 },
    { id: 'x1-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x1-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 2349, level: 1 },
    { id: 'x1-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x1-e', type: 'env', name: 'shimmer', peak: 0.45, attack: 0.11, decay: 0.3, sustain: 0, attackCurve: 'lin', floor: 0.0054, delay: 0.05 },
    { id: 'x1-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x2-r', type: 'noise', name: 'trembling', freq: 23, steps: 1, loopLen: 1.3, rate: 1, level: 0.95 },
    { id: 'x2-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x2-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 3136, level: 1 },
    { id: 'x2-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x2-e', type: 'env', name: 'shimmer', peak: 0.36, attack: 0.11, decay: 0.3, sustain: 0, attackCurve: 'lin', floor: 0.0043, delay: 0.08 },
    { id: 'x2-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7500, Q: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.099 },
  ], cables: [
    { from: 'n', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'lo-o', to: 'lo-g' }, { from: 'lo-e', to: 'lo-g', port: 'gain' }, { from: 'lo-b', to: 'lo-o', port: 'freq' }, { from: 'lo-g', to: 'sum' },
    { from: 'sh', to: 'sum' },
    { from: 'x1-r', to: 'x1-l' },
    { from: 'x1-o', to: 'x1-g' }, { from: 'x1-e', to: 'x1-g', port: 'gain' }, { from: 'x1-g', to: 'x1-t' }, { from: 'x1-l', to: 'x1-t', port: 'gain' }, { from: 'x1-t', to: 'sh' },
    { from: 'x2-r', to: 'x2-l' },
    { from: 'x2-o', to: 'x2-g' }, { from: 'x2-e', to: 'x2-g', port: 'gain' }, { from: 'x2-g', to: 'x2-t' }, { from: 'x2-l', to: 'x2-t', port: 'gain' }, { from: 'x2-t', to: 'sh' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  'DINO — ANSWER RIGHT': { group: 'LIGHT', project: 'dino', name: 'The right answer: a small bright lift', kind: 'perc', dur: 0.8, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'br-f', type: 'filter', name: 'breath, going up', ftype: 'bandpass', freq: 800, Q: 0.9, freqEnd: 4400, glide: 0.32 },
    { id: 'br-g', type: 'gain', name: 'breath, going up', gain: 0 },
    { id: 'br-e', type: 'env', name: 'breath, going up', peak: 1.3, attack: 0.14, decay: 0.48, sustain: 0, attackCurve: 'lin', floor: 0.039 },
    { id: 'a-o', type: 'osc', name: 'C', wave: 'sine', freq: 523.25, level: 1 },
    { id: 'a-g', type: 'gain', name: 'C', gain: 0 },
    { id: 'a-e', type: 'env', name: 'C', peak: 0.24, attack: 0.035, decay: 0.3, sustain: 0, attackCurve: 'lin', floor: 0.0029 },
    { id: 'b-o', type: 'osc', name: 'up to G', wave: 'sine', freq: 784, level: 1 },
    { id: 'b-g', type: 'gain', name: 'up to G', gain: 0 },
    { id: 'b-e', type: 'env', name: 'up to G', peak: 0.3, attack: 0.075, decay: 0.55, sustain: 0, attackCurve: 'lin', floor: 0.0036, delay: 0.085 },
    { id: 'b2-o', type: 'osc', name: 'G, an octave over it', wave: 'sine', freq: 1568, level: 1 },
    { id: 'b2-g', type: 'gain', name: 'G, an octave over it', gain: 0 },
    { id: 'b2-e', type: 'env', name: 'G, an octave over it', peak: 0.1, attack: 0.09, decay: 0.45, sustain: 0, attackCurve: 'lin', floor: 0.0012, delay: 0.085 },
    { id: 'sh', type: 'gain', name: 'shimmer', gain: 0.42 },
    { id: 'x1-r', type: 'noise', name: 'trembling', freq: 19, steps: 1, loopLen: 1, rate: 1, level: 0.95 },
    { id: 'x1-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x1-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 2093, level: 1 },
    { id: 'x1-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x1-e', type: 'env', name: 'shimmer', peak: 0.6, attack: 0.12, decay: 0.55, sustain: 0, attackCurve: 'lin', floor: 0.0072, delay: 0.1 },
    { id: 'x1-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x2-r', type: 'noise', name: 'trembling', freq: 23, steps: 1, loopLen: 1.3, rate: 1, level: 0.95 },
    { id: 'x2-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x2-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 3136, level: 1 },
    { id: 'x2-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x2-e', type: 'env', name: 'shimmer', peak: 0.48, attack: 0.12, decay: 0.55, sustain: 0, attackCurve: 'lin', floor: 0.0058, delay: 0.13 },
    { id: 'x2-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x3-r', type: 'noise', name: 'trembling', freq: 31, steps: 1, loopLen: 0.7, rate: 1, level: 0.95 },
    { id: 'x3-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x3-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 4699, level: 1 },
    { id: 'x3-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x3-e', type: 'env', name: 'shimmer', peak: 0.33, attack: 0.12, decay: 0.55, sustain: 0, attackCurve: 'lin', floor: 0.004, delay: 0.16 },
    { id: 'x3-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 8000, Q: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.139 },
  ], cables: [
    { from: 'n', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'a-o', to: 'a-g' }, { from: 'a-e', to: 'a-g', port: 'gain' }, { from: 'a-g', to: 'sum' },
    { from: 'b-o', to: 'b-g' }, { from: 'b-e', to: 'b-g', port: 'gain' }, { from: 'b-g', to: 'sum' },
    { from: 'b2-o', to: 'b2-g' }, { from: 'b2-e', to: 'b2-g', port: 'gain' }, { from: 'b2-g', to: 'sum' },
    { from: 'sh', to: 'sum' },
    { from: 'x1-r', to: 'x1-l' },
    { from: 'x1-o', to: 'x1-g' }, { from: 'x1-e', to: 'x1-g', port: 'gain' }, { from: 'x1-g', to: 'x1-t' }, { from: 'x1-l', to: 'x1-t', port: 'gain' }, { from: 'x1-t', to: 'sh' },
    { from: 'x2-r', to: 'x2-l' },
    { from: 'x2-o', to: 'x2-g' }, { from: 'x2-e', to: 'x2-g', port: 'gain' }, { from: 'x2-g', to: 'x2-t' }, { from: 'x2-l', to: 'x2-t', port: 'gain' }, { from: 'x2-t', to: 'sh' },
    { from: 'x3-r', to: 'x3-l' },
    { from: 'x3-o', to: 'x3-g' }, { from: 'x3-e', to: 'x3-g', port: 'gain' }, { from: 'x3-g', to: 'x3-t' }, { from: 'x3-l', to: 'x3-t', port: 'gain' }, { from: 'x3-t', to: 'sh' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  'DINO — ANSWER WRONG': { group: 'LIGHT', project: 'dino', name: 'Not that one: a soft low dip', kind: 'perc', dur: 0.55, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'br-f', type: 'filter', name: 'breath, going down', ftype: 'bandpass', freq: 1100, Q: 1, freqEnd: 330, glide: 0.26 },
    { id: 'br-g', type: 'gain', name: 'breath, going down', gain: 0 },
    { id: 'br-e', type: 'env', name: 'breath, going down', peak: 1.4, attack: 0.05, decay: 0.34, sustain: 0, attackCurve: 'lin', floor: 0.042 },
    { id: 'a-o', type: 'osc', name: 'a soft note that dips', wave: 'sine', freq: 330, freqMod: 1, level: 1 },
    { id: 'a-g', type: 'gain', name: 'a soft note that dips', gain: 0 },
    { id: 'a-e', type: 'env', name: 'a soft note that dips', peak: 0.38, attack: 0.05, decay: 0.42, sustain: 0, attackCurve: 'lin', floor: 0.0046 },
    { id: 'a-b', type: 'env', name: 'a soft note that dips bends', peak: -68, attack: 0.17, decay: 0.26, sustain: 0, attackCurve: 'lin', delay: 0.04 },
    { id: 'a2-o', type: 'osc', name: 'its octave, faint', wave: 'sine', freq: 660, freqMod: 1, level: 1 },
    { id: 'a2-g', type: 'gain', name: 'its octave, faint', gain: 0 },
    { id: 'a2-e', type: 'env', name: 'its octave, faint', peak: 0.07, attack: 0.05, decay: 0.3, sustain: 0, attackCurve: 'lin', floor: 0.00084 },
    { id: 'a2-b', type: 'env', name: 'its octave, faint bends', peak: -136, attack: 0.17, decay: 0.14, sustain: 0, attackCurve: 'lin', delay: 0.04 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 2600, Q: 0 },
    { id: 'out', type: 'out', name: 'output', gain: 0.148 },
  ], cables: [
    { from: 'n', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'a-o', to: 'a-g' }, { from: 'a-e', to: 'a-g', port: 'gain' }, { from: 'a-b', to: 'a-o', port: 'freq' }, { from: 'a-g', to: 'sum' },
    { from: 'a2-o', to: 'a2-g' }, { from: 'a2-e', to: 'a2-g', port: 'gain' }, { from: 'a2-b', to: 'a2-o', port: 'freq' }, { from: 'a2-g', to: 'sum' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  'DINO — RING FILLS': { group: 'LIGHT', project: 'dino', name: 'The ring fills while the key is held (rises for 3 s, then holds until stopped)', kind: 'mech', dur: 9, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'gate', type: 'env', name: 'on, and off softly when let go', peak: 1, attack: 0.05, decay: 0.01, sustain: 1, attackCurve: 'lin', release: 0.18 },
    { id: 'all', type: 'gain', name: 'on and off', gain: 0 },
    { id: 'rise', type: 'env', name: 'the climb (3 s), then it stays', peak: 1, attack: 3, decay: 60, sustain: 0, attackCurve: 'lin', floor: 0.95 },
    { id: 'r-br', type: 'math', name: 'climb to breath', mul: 1900 },
    { id: 'r-lo', type: 'math', name: 'climb to pitch', mul: 196 },
    { id: 'r-l2', type: 'math', name: 'climb to pitch', mul: 392 },
    { id: 'r-lv', type: 'math', name: 'climb to loudness', mul: 0.62 },
    { id: 'r-pu', type: 'math', name: 'quicker as it fills', mul: 6 },
    { id: 'br-f', type: 'filter', name: 'breath', ftype: 'bandpass', freq: 480, Q: 1.3 },
    { id: 'br-g', type: 'gain', name: 'breath, more as it fills', gain: 0.42 },
    { id: 'pu-o', type: 'osc', name: 'a slow pulse', wave: 'sine', freq: 3, freqMod: 1, level: 0.16 },
    { id: 'pu', type: 'gain', name: 'a slow pulse', gain: 0.84 },
    { id: 'lo', type: 'osc', name: 'soft low note, climbing an octave', wave: 'sine', freq: 196, freqMod: 1, level: 0.085 },
    { id: 'l2', type: 'osc', name: 'its octave', wave: 'sine', freq: 392, freqMod: 1, level: 0.035 },
    { id: 'sh', type: 'gain', name: 'shimmer', gain: 0.2 },
    { id: 'x1-r', type: 'noise', name: 'trembling', freq: 19, steps: 1, loopLen: 1, rate: 1, level: 0.95 },
    { id: 'x1-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x1-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 2093, level: 1 },
    { id: 'x1-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x1-e', type: 'env', name: 'shimmer', peak: 0.6, attack: 1.8, decay: 60, sustain: 0, attackCurve: 'lin', floor: 0.33, delay: 1 },
    { id: 'x1-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x2-r', type: 'noise', name: 'trembling', freq: 23, steps: 1, loopLen: 1.3, rate: 1, level: 0.95 },
    { id: 'x2-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x2-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 3136, level: 1 },
    { id: 'x2-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x2-e', type: 'env', name: 'shimmer', peak: 0.48, attack: 1.8, decay: 60, sustain: 0, attackCurve: 'lin', floor: 0.26, delay: 1.03 },
    { id: 'x2-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7000, Q: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.114 },
  ], cables: [
    { from: 'gate', to: 'all', port: 'gain' }, { from: 'all', to: 'sum' },
    { from: 'rise', to: 'r-br' }, { from: 'rise', to: 'r-lo' }, { from: 'rise', to: 'r-l2' }, { from: 'rise', to: 'r-lv' }, { from: 'rise', to: 'r-pu' },
    { from: 'n', to: 'br-f' }, { from: 'r-br', to: 'br-f', port: 'freq' }, { from: 'br-f', to: 'br-g' }, { from: 'r-lv', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'pu' },
    { from: 'r-pu', to: 'pu-o', port: 'freq' }, { from: 'pu-o', to: 'pu', port: 'gain' }, { from: 'pu', to: 'all' },
    { from: 'r-lo', to: 'lo', port: 'freq' }, { from: 'r-l2', to: 'l2', port: 'freq' }, { from: 'lo', to: 'pu' }, { from: 'l2', to: 'pu' },
    { from: 'sh', to: 'pu' },
    { from: 'x1-r', to: 'x1-l' },
    { from: 'x1-o', to: 'x1-g' }, { from: 'x1-e', to: 'x1-g', port: 'gain' }, { from: 'x1-g', to: 'x1-t' }, { from: 'x1-l', to: 'x1-t', port: 'gain' }, { from: 'x1-t', to: 'sh' },
    { from: 'x2-r', to: 'x2-l' },
    { from: 'x2-o', to: 'x2-g' }, { from: 'x2-e', to: 'x2-g', port: 'gain' }, { from: 'x2-g', to: 'x2-t' }, { from: 'x2-l', to: 'x2-t', port: 'gain' }, { from: 'x2-t', to: 'sh' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  'DINO — RING FULL': { group: 'LIGHT', project: 'dino', name: 'The ring closes', kind: 'perc', dur: 0.55, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'br-f', type: 'filter', name: 'a breath let go', ftype: 'bandpass', freq: 2900, Q: 0.9, freqEnd: 900, glide: 0.3 },
    { id: 'br-g', type: 'gain', name: 'a breath let go', gain: 0 },
    { id: 'br-e', type: 'env', name: 'a breath let go', peak: 1.6, attack: 0.025, decay: 0.4, sustain: 0, attackCurve: 'lin', floor: 0.048 },
    { id: 'a-o', type: 'osc', name: 'G', wave: 'sine', freq: 392, level: 1 },
    { id: 'a-g', type: 'gain', name: 'G', gain: 0 },
    { id: 'a-e', type: 'env', name: 'G', peak: 0.18, attack: 0.03, decay: 0.42, sustain: 0, attackCurve: 'lin', floor: 0.0022 },
    { id: 'b-o', type: 'osc', name: 'and the G over it', wave: 'sine', freq: 784, level: 1 },
    { id: 'b-g', type: 'gain', name: 'and the G over it', gain: 0 },
    { id: 'b-e', type: 'env', name: 'and the G over it', peak: 0.17, attack: 0.03, decay: 0.42, sustain: 0, attackCurve: 'lin', floor: 0.002 },
    { id: 'sh', type: 'gain', name: 'shimmer', gain: 0.4 },
    { id: 'x1-r', type: 'noise', name: 'trembling', freq: 19, steps: 1, loopLen: 1, rate: 1, level: 0.95 },
    { id: 'x1-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x1-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 2349, level: 1 },
    { id: 'x1-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x1-e', type: 'env', name: 'shimmer', peak: 0.6, attack: 0.05, decay: 0.45, sustain: 0, attackCurve: 'lin', floor: 0.0072 },
    { id: 'x1-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x2-r', type: 'noise', name: 'trembling', freq: 23, steps: 1, loopLen: 1.3, rate: 1, level: 0.95 },
    { id: 'x2-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x2-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 3136, level: 1 },
    { id: 'x2-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x2-e', type: 'env', name: 'shimmer', peak: 0.48, attack: 0.05, decay: 0.45, sustain: 0, attackCurve: 'lin', floor: 0.0058, delay: 0.03 },
    { id: 'x2-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x3-r', type: 'noise', name: 'trembling', freq: 31, steps: 1, loopLen: 0.7, rate: 1, level: 0.95 },
    { id: 'x3-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x3-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 4699, level: 1 },
    { id: 'x3-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x3-e', type: 'env', name: 'shimmer', peak: 0.33, attack: 0.05, decay: 0.45, sustain: 0, attackCurve: 'lin', floor: 0.004, delay: 0.06 },
    { id: 'x3-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7500, Q: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.107 },
  ], cables: [
    { from: 'n', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'a-o', to: 'a-g' }, { from: 'a-e', to: 'a-g', port: 'gain' }, { from: 'a-g', to: 'sum' },
    { from: 'b-o', to: 'b-g' }, { from: 'b-e', to: 'b-g', port: 'gain' }, { from: 'b-g', to: 'sum' },
    { from: 'sh', to: 'sum' },
    { from: 'x1-r', to: 'x1-l' },
    { from: 'x1-o', to: 'x1-g' }, { from: 'x1-e', to: 'x1-g', port: 'gain' }, { from: 'x1-g', to: 'x1-t' }, { from: 'x1-l', to: 'x1-t', port: 'gain' }, { from: 'x1-t', to: 'sh' },
    { from: 'x2-r', to: 'x2-l' },
    { from: 'x2-o', to: 'x2-g' }, { from: 'x2-e', to: 'x2-g', port: 'gain' }, { from: 'x2-g', to: 'x2-t' }, { from: 'x2-l', to: 'x2-t', port: 'gain' }, { from: 'x2-t', to: 'sh' },
    { from: 'x3-r', to: 'x3-l' },
    { from: 'x3-o', to: 'x3-g' }, { from: 'x3-e', to: 'x3-g', port: 'gain' }, { from: 'x3-g', to: 'x3-t' }, { from: 'x3-l', to: 'x3-t', port: 'gain' }, { from: 'x3-t', to: 'sh' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  'DINO — BEAM LIFTS': { group: 'LIGHT', project: 'dino', name: 'One thing leaves the world and goes up the beam', kind: 'perc', dur: 0.4, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'br-f', type: 'filter', name: 'breath, going up', ftype: 'bandpass', freq: 620, Q: 1.5, freqEnd: 3600, glide: 0.3 },
    { id: 'br-g', type: 'gain', name: 'breath, going up', gain: 0 },
    { id: 'br-e', type: 'env', name: 'breath, going up', peak: 1.2, attack: 0.09, decay: 0.24, sustain: 0, attackCurve: 'lin', floor: 0.024 },
    { id: 'lo-o', type: 'osc', name: 'a thin note lifted with it', wave: 'sine', freq: 523.25, freqMod: 1, level: 1 },
    { id: 'lo-g', type: 'gain', name: 'a thin note lifted with it', gain: 0 },
    { id: 'lo-e', type: 'env', name: 'a thin note lifted with it', peak: 0.085, attack: 0.06, decay: 0.22, sustain: 0, attackCurve: 'lin', floor: 0.001 },
    { id: 'lo-b', type: 'env', name: 'a thin note lifted with it bends', peak: 262, attack: 0.26, decay: 0.01, sustain: 1, attackCurve: 'lin', release: 0.02, hold: 0.02 },
    { id: 'gl-r', type: 'noise', name: 'glitter', freq: 67, steps: 1, loopLen: 1, rate: 1, level: 0.6 },
    { id: 'gl-f', type: 'filter', name: 'glitter', ftype: 'bandpass', freq: 5200, Q: 1.4 },
    { id: 'gl-g', type: 'gain', name: 'glitter', gain: 0 },
    { id: 'gl-e', type: 'env', name: 'glitter', peak: 0.5, attack: 0.08, decay: 0.26, sustain: 0, attackCurve: 'lin', floor: 0.005, delay: 0.04 },
    { id: 'gl-t', type: 'gain', name: 'glitter', gain: 0.4 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>br-f', type: 'math', name: 'tone moves it', mul: 200 },
    { id: 't>gl-f', type: 'math', name: 'tone moves it', mul: 700 },
    { id: 't>lo-o', type: 'math', name: 'tone moves it', mul: 45 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7500, Q: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.137 },
  ], cables: [
    { from: 'n', to: 'br-f' }, { from: 'n2', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'lo-o', to: 'lo-g' }, { from: 'lo-e', to: 'lo-g', port: 'gain' }, { from: 'lo-b', to: 'lo-o', port: 'freq' }, { from: 'lo-g', to: 'sum' },
    { from: 'n2', to: 'gl-f' }, { from: 'gl-f', to: 'gl-g' }, { from: 'gl-e', to: 'gl-g', port: 'gain' }, { from: 'gl-g', to: 'gl-t' }, { from: 'gl-r', to: 'gl-t', port: 'gain' }, { from: 'gl-t', to: 'sum' },
    { from: 'tone', to: 't>br-f' }, { from: 't>br-f', to: 'br-f', port: 'freq' }, { from: 'tone', to: 't>gl-f' }, { from: 't>gl-f', to: 'gl-f', port: 'freq' }, { from: 'tone', to: 't>lo-o' }, { from: 't>lo-o', to: 'lo-o', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  'DINO — BEAM LANDS': { group: 'LIGHT', project: 'dino', name: 'The bar takes it in (+4 wood)', kind: 'perc', dur: 0.6, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'br-f', type: 'filter', name: 'breath, settling', ftype: 'bandpass', freq: 2700, Q: 0.9, freqEnd: 480, glide: 0.26 },
    { id: 'br-g', type: 'gain', name: 'breath, settling', gain: 0 },
    { id: 'br-e', type: 'env', name: 'breath, settling', peak: 1.6, attack: 0.02, decay: 0.36, sustain: 0, attackCurve: 'lin', floor: 0.048 },
    { id: 'a-o', type: 'osc', name: 'low G, settling', wave: 'sine', freq: 415, freqMod: 1, level: 1 },
    { id: 'a-g', type: 'gain', name: 'low G, settling', gain: 0 },
    { id: 'a-e', type: 'env', name: 'low G, settling', peak: 0.26, attack: 0.025, decay: 0.45, sustain: 0, attackCurve: 'lin', floor: 0.0031 },
    { id: 'a-b', type: 'env', name: 'low G, settling bends', peak: -23, attack: 0.08, decay: 0.395, sustain: 0, attackCurve: 'lin' },
    { id: 'b-o', type: 'osc', name: 'D over it, faint', wave: 'sine', freq: 587.33, level: 1 },
    { id: 'b-g', type: 'gain', name: 'D over it, faint', gain: 0 },
    { id: 'b-e', type: 'env', name: 'D over it, faint', peak: 0.09, attack: 0.04, decay: 0.4, sustain: 0, attackCurve: 'lin', floor: 0.0011, delay: 0.03 },
    { id: 'sh', type: 'gain', name: 'shimmer', gain: 0.34 },
    { id: 'x1-r', type: 'noise', name: 'trembling', freq: 19, steps: 1, loopLen: 1, rate: 1, level: 0.95 },
    { id: 'x1-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x1-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 2349, level: 1 },
    { id: 'x1-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x1-e', type: 'env', name: 'shimmer', peak: 0.55, attack: 0.05, decay: 0.42, sustain: 0, attackCurve: 'lin', floor: 0.0066, delay: 0.02 },
    { id: 'x1-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x2-r', type: 'noise', name: 'trembling', freq: 23, steps: 1, loopLen: 1.3, rate: 1, level: 0.95 },
    { id: 'x2-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x2-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 3136, level: 1 },
    { id: 'x2-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x2-e', type: 'env', name: 'shimmer', peak: 0.44, attack: 0.05, decay: 0.42, sustain: 0, attackCurve: 'lin', floor: 0.0053, delay: 0.05 },
    { id: 'x2-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7000, Q: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.114 },
  ], cables: [
    { from: 'n', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'a-o', to: 'a-g' }, { from: 'a-e', to: 'a-g', port: 'gain' }, { from: 'a-b', to: 'a-o', port: 'freq' }, { from: 'a-g', to: 'sum' },
    { from: 'b-o', to: 'b-g' }, { from: 'b-e', to: 'b-g', port: 'gain' }, { from: 'b-g', to: 'sum' },
    { from: 'sh', to: 'sum' },
    { from: 'x1-r', to: 'x1-l' },
    { from: 'x1-o', to: 'x1-g' }, { from: 'x1-e', to: 'x1-g', port: 'gain' }, { from: 'x1-g', to: 'x1-t' }, { from: 'x1-l', to: 'x1-t', port: 'gain' }, { from: 'x1-t', to: 'sh' },
    { from: 'x2-r', to: 'x2-l' },
    { from: 'x2-o', to: 'x2-g' }, { from: 'x2-e', to: 'x2-g', port: 'gain' }, { from: 'x2-g', to: 'x2-t' }, { from: 'x2-l', to: 'x2-t', port: 'gain' }, { from: 'x2-t', to: 'sh' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  'DINO — PACK FULL': { group: 'LIGHT', project: 'dino', name: 'Full: one low soft sound', kind: 'perc', dur: 0.6, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'br-f', type: 'filter', name: 'breath', ftype: 'bandpass', freq: 520, Q: 1, freqEnd: 300, glide: 0.3 },
    { id: 'br-g', type: 'gain', name: 'breath', gain: 0 },
    { id: 'br-e', type: 'env', name: 'breath', peak: 1.2, attack: 0.03, decay: 0.36, sustain: 0, attackCurve: 'lin', floor: 0.036 },
    { id: 'a-o', type: 'osc', name: 'low G', wave: 'sine', freq: 196, level: 1 },
    { id: 'a-g', type: 'gain', name: 'low G', gain: 0 },
    { id: 'a-e', type: 'env', name: 'low G', peak: 0.42, attack: 0.03, decay: 0.5, sustain: 0, attackCurve: 'lin', floor: 0.005 },
    { id: 'b-o', type: 'osc', name: 'its octave (what a phone plays)', wave: 'sine', freq: 392, level: 1 },
    { id: 'b-g', type: 'gain', name: 'its octave (what a phone plays)', gain: 0 },
    { id: 'b-e', type: 'env', name: 'its octave (what a phone plays)', peak: 0.24, attack: 0.03, decay: 0.42, sustain: 0, attackCurve: 'lin', floor: 0.0029 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 1800, Q: 0 },
    { id: 'out', type: 'out', name: 'output', gain: 0.172 },
  ], cables: [
    { from: 'n', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'a-o', to: 'a-g' }, { from: 'a-e', to: 'a-g', port: 'gain' }, { from: 'a-g', to: 'sum' },
    { from: 'b-o', to: 'b-g' }, { from: 'b-e', to: 'b-g', port: 'gain' }, { from: 'b-g', to: 'sum' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  'DINO — INVENTORY OPENS': { group: 'LIGHT', project: 'dino', name: 'The inventory unfolds from the wrist', kind: 'perc', dur: 1.05, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'br-f', type: 'filter', name: 'breath, going up', ftype: 'bandpass', freq: 320, Q: 0.9, freqEnd: 2500, glide: 0.62 },
    { id: 'br-g', type: 'gain', name: 'breath, going up', gain: 0 },
    { id: 'br-e', type: 'env', name: 'breath, going up', peak: 1.5, attack: 0.36, decay: 0.5, sustain: 0, attackCurve: 'lin', floor: 0.045 },
    { id: 'lo-o', type: 'osc', name: 'low C', wave: 'sine', freq: 261.63, freqMod: 1, level: 1 },
    { id: 'lo-g', type: 'gain', name: 'low C', gain: 0 },
    { id: 'lo-e', type: 'env', name: 'low C', peak: 0.16, attack: 0.14, decay: 0.65, sustain: 0, attackCurve: 'lin', floor: 0.0019 },
    { id: 'lo-b', type: 'env', name: 'low C bends', peak: 130.4, attack: 0.55, decay: 0.01, sustain: 1, attackCurve: 'lin', release: 0.02, hold: 0.24 },
    { id: 'hi-o', type: 'osc', name: 'the G over it', wave: 'sine', freq: 523.25, freqMod: 1, level: 1 },
    { id: 'hi-g', type: 'gain', name: 'the G over it', gain: 0 },
    { id: 'hi-e', type: 'env', name: 'the G over it', peak: 0.08, attack: 0.28, decay: 0.55, sustain: 0, attackCurve: 'lin', floor: 0.00096, delay: 0.12 },
    { id: 'hi-b', type: 'env', name: 'the G over it bends', peak: 261, attack: 0.45, decay: 0.01, sustain: 1, attackCurve: 'lin', delay: 0.1, release: 0.02, hold: 0.4 },
    { id: 'sh', type: 'gain', name: 'shimmer', gain: 0.32 },
    { id: 'x1-r', type: 'noise', name: 'trembling', freq: 19, steps: 1, loopLen: 1, rate: 1, level: 0.95 },
    { id: 'x1-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x1-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 2093, level: 1 },
    { id: 'x1-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x1-e', type: 'env', name: 'shimmer', peak: 0.55, attack: 0.3, decay: 0.55, sustain: 0, attackCurve: 'lin', floor: 0.0066, delay: 0.16 },
    { id: 'x1-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x2-r', type: 'noise', name: 'trembling', freq: 23, steps: 1, loopLen: 1.3, rate: 1, level: 0.95 },
    { id: 'x2-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x2-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 3136, level: 1 },
    { id: 'x2-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x2-e', type: 'env', name: 'shimmer', peak: 0.44, attack: 0.3, decay: 0.55, sustain: 0, attackCurve: 'lin', floor: 0.0053, delay: 0.19 },
    { id: 'x2-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x3-r', type: 'noise', name: 'trembling', freq: 31, steps: 1, loopLen: 0.7, rate: 1, level: 0.95 },
    { id: 'x3-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x3-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 4186, level: 1 },
    { id: 'x3-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x3-e', type: 'env', name: 'shimmer', peak: 0.3025, attack: 0.3, decay: 0.55, sustain: 0, attackCurve: 'lin', floor: 0.0036, delay: 0.22 },
    { id: 'x3-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7500, Q: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.136 },
  ], cables: [
    { from: 'n', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'lo-o', to: 'lo-g' }, { from: 'lo-e', to: 'lo-g', port: 'gain' }, { from: 'lo-b', to: 'lo-o', port: 'freq' }, { from: 'lo-g', to: 'sum' },
    { from: 'hi-o', to: 'hi-g' }, { from: 'hi-e', to: 'hi-g', port: 'gain' }, { from: 'hi-b', to: 'hi-o', port: 'freq' }, { from: 'hi-g', to: 'sum' },
    { from: 'sh', to: 'sum' },
    { from: 'x1-r', to: 'x1-l' },
    { from: 'x1-o', to: 'x1-g' }, { from: 'x1-e', to: 'x1-g', port: 'gain' }, { from: 'x1-g', to: 'x1-t' }, { from: 'x1-l', to: 'x1-t', port: 'gain' }, { from: 'x1-t', to: 'sh' },
    { from: 'x2-r', to: 'x2-l' },
    { from: 'x2-o', to: 'x2-g' }, { from: 'x2-e', to: 'x2-g', port: 'gain' }, { from: 'x2-g', to: 'x2-t' }, { from: 'x2-l', to: 'x2-t', port: 'gain' }, { from: 'x2-t', to: 'sh' },
    { from: 'x3-r', to: 'x3-l' },
    { from: 'x3-o', to: 'x3-g' }, { from: 'x3-e', to: 'x3-g', port: 'gain' }, { from: 'x3-g', to: 'x3-t' }, { from: 'x3-l', to: 'x3-t', port: 'gain' }, { from: 'x3-t', to: 'sh' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  'DINO — INVENTORY SHUTS': { group: 'LIGHT', project: 'dino', name: 'The inventory folds back into the wrist', kind: 'perc', dur: 0.65, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'br-f', type: 'filter', name: 'breath, going down', ftype: 'bandpass', freq: 2400, Q: 0.9, freqEnd: 300, glide: 0.46 },
    { id: 'br-g', type: 'gain', name: 'breath, going down', gain: 0 },
    { id: 'br-e', type: 'env', name: 'breath, going down', peak: 1.6, attack: 0.05, decay: 0.52, sustain: 0, attackCurve: 'lin', floor: 0.048 },
    { id: 'lo-o', type: 'osc', name: 'low, going home', wave: 'sine', freq: 392, freqMod: 1, level: 1 },
    { id: 'lo-g', type: 'gain', name: 'low, going home', gain: 0 },
    { id: 'lo-e', type: 'env', name: 'low, going home', peak: 0.2, attack: 0.05, decay: 0.5, sustain: 0, attackCurve: 'lin', floor: 0.0024 },
    { id: 'lo-b', type: 'env', name: 'low, going home bends', peak: -130.4, attack: 0.38, decay: 0.17, sustain: 0, attackCurve: 'lin' },
    { id: 'sh', type: 'gain', name: 'shimmer', gain: 0.3 },
    { id: 'x1-r', type: 'noise', name: 'trembling', freq: 19, steps: 1, loopLen: 1, rate: 1, level: 0.95 },
    { id: 'x1-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x1-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 2093, level: 1 },
    { id: 'x1-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x1-e', type: 'env', name: 'shimmer', peak: 0.5, attack: 0.03, decay: 0.4, sustain: 0, attackCurve: 'lin', floor: 0.006 },
    { id: 'x1-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x2-r', type: 'noise', name: 'trembling', freq: 23, steps: 1, loopLen: 1.3, rate: 1, level: 0.95 },
    { id: 'x2-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x2-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 3136, level: 1 },
    { id: 'x2-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x2-e', type: 'env', name: 'shimmer', peak: 0.4, attack: 0.03, decay: 0.4, sustain: 0, attackCurve: 'lin', floor: 0.0048, delay: 0.03 },
    { id: 'x2-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 6500, Q: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.081 },
  ], cables: [
    { from: 'n', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'lo-o', to: 'lo-g' }, { from: 'lo-e', to: 'lo-g', port: 'gain' }, { from: 'lo-b', to: 'lo-o', port: 'freq' }, { from: 'lo-g', to: 'sum' },
    { from: 'sh', to: 'sum' },
    { from: 'x1-r', to: 'x1-l' },
    { from: 'x1-o', to: 'x1-g' }, { from: 'x1-e', to: 'x1-g', port: 'gain' }, { from: 'x1-g', to: 'x1-t' }, { from: 'x1-l', to: 'x1-t', port: 'gain' }, { from: 'x1-t', to: 'sh' },
    { from: 'x2-r', to: 'x2-l' },
    { from: 'x2-o', to: 'x2-g' }, { from: 'x2-e', to: 'x2-g', port: 'gain' }, { from: 'x2-g', to: 'x2-t' }, { from: 'x2-l', to: 'x2-t', port: 'gain' }, { from: 'x2-t', to: 'sh' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },

  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — A FENCE BY HAND (SLICE 3, 2026-12-25): a wooden post stood into the ground, a split log laid on its posts, a side taken down, a gate of
  //  rails swung by hand. All of it is noise and nothing else: no pitched note, nothing that rings. A hit is a short broad burst with tiny repeats a
  //  few thousandths of a second behind it, over a dull knock and a thump. Each starts at its first sample. A gate's leaf swings for 0.87 s
  //  (labs/dino/fencework.js in the game) and comes to rest still moving: its knock is on that moment.
  //  KNOB (a VALUE node): tone  -1 .. 1, a new random number for every play (0.6 either way is plenty). Beside it each patch throws a few dice of its own
  //  (a random step held once a play), so two plays are hardly ever alike even if nobody turns the knob; turned, never.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — POST SET': { group: 'FENCES', project: 'dino', name: 'A wooden post stood into the ground (wood into earth)', kind: 'perc', dur: 0.5, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'th-f', type: 'filter', name: 'thump into the earth', ftype: 'lowpass', freq: 135, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'thump into the earth', gain: 0 },
    { id: 'th-e1', type: 'env', name: 'thump into the earth', peak: 2.6, attack: 0, decay: 0.5, sustain: 0 },
    { id: 'th-e2', type: 'env', name: 'thump into the earth', peak: 0.7, attack: 0.01, decay: 0.3, sustain: 0, delay: 0.075 },
    { id: 'bo-f', type: 'filter', name: 'the wood of it', ftype: 'bandpass', freq: 300, Q: 0.8 },
    { id: 'bo-g', type: 'gain', name: 'the wood of it', gain: 0 },
    { id: 'bo-e', type: 'env', name: 'the wood of it', peak: 1.9, attack: 0, decay: 0.22, sustain: 0 },
    { id: 'ct-f', type: 'filter', name: 'the foot strikes', ftype: 'bandpass', freq: 820, Q: 0.5 },
    { id: 'ct-g', type: 'gain', name: 'the foot strikes', gain: 0 },
    { id: 'ct-e', type: 'env', name: 'the foot strikes', peak: 1.1, attack: 0, decay: 0.06, sustain: 0 },
    { id: 'r1-f', type: 'filter', name: 'its repeat', ftype: 'bandpass', freq: 1300, Q: 0.6 },
    { id: 'r1-g', type: 'gain', name: 'its repeat', gain: 0 },
    { id: 'r1-e', type: 'env', name: 'its repeat', peak: 0.5, attack: 0, decay: 0.03, sustain: 0 },
    { id: 'r1-d', type: 'delay', name: 'its repeat, how late', time: 0.0085, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'ga', type: 'noise', name: 'grit', freq: 131, steps: 1, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'gb', type: 'noise', name: 'grit', freq: 47, steps: 1, loopLen: 1, rate: 1, level: 1 },
    { id: 'gr-f', type: 'filter', name: 'grit pressed aside', ftype: 'bandpass', freq: 2300, Q: 0.5 },
    { id: 'gr-g', type: 'gain', name: 'grit pressed aside', gain: 0 },
    { id: 'gr-e', type: 'env', name: 'grit pressed aside', peak: 0.55, attack: 0.008, decay: 0.4, sustain: 0, floor: 0.0022, delay: 0.006 },
    { id: 'gr-a', type: 'gain', name: 'grit pressed aside', gain: 0.3 },
    { id: 'gr-b', type: 'gain', name: 'grit pressed aside', gain: 0.4 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>th-f', type: 'math', name: 'tone moves it', mul: 24 },
    { id: 't>bo-f', type: 'math', name: 'tone moves it', mul: 60 },
    { id: 't>ct-f', type: 'math', name: 'tone moves it', mul: 230 },
    { id: 't>r1-d', type: 'math', name: 'tone moves it', mul: 0.004 },
    { id: 't>gr-f', type: 'math', name: 'tone moves it', mul: 500 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: -0.4 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>bo-f', type: 'math', name: 'the throw moves it', mul: 45 },
    { id: 'd1>gr-b', type: 'math', name: 'the throw moves it', mul: 0.25 },
    { id: 'd1>n2', type: 'math', name: 'the throw moves it', mul: 0.12 },
    { id: 'd1>n3', type: 'math', name: 'the throw moves it', mul: 0.15 },
    { id: 'd2', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 1.1, rate: 1, level: 1 },
    { id: 'd2>r1-d', type: 'math', name: 'the throw moves it', mul: 0.003 },
    { id: 'd2>ct-f', type: 'math', name: 'the throw moves it', mul: 160 },
    { id: 'd2>sum', type: 'math', name: 'the throw moves it', mul: 0.12 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 4200, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.09 },
    { id: 'out', type: 'out', name: 'output', gain: 0.6 },
  ], cables: [
    { from: 'n3', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e1', to: 'th-g', port: 'gain' }, { from: 'th-e2', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'sum' },
    { from: 'n2', to: 'bo-f' }, { from: 'bo-f', to: 'bo-g' }, { from: 'bo-e', to: 'bo-g', port: 'gain' }, { from: 'bo-g', to: 'sum' },
    { from: 'n', to: 'ct-f' }, { from: 'ct-f', to: 'ct-g' }, { from: 'ct-e', to: 'ct-g', port: 'gain' }, { from: 'ct-g', to: 'sum' },
    { from: 'n2', to: 'r1-f' }, { from: 'r1-f', to: 'r1-g' }, { from: 'r1-e', to: 'r1-g', port: 'gain' }, { from: 'r1-g', to: 'r1-d' }, { from: 'r1-d', to: 'sum' },
    { from: 'n', to: 'gr-f' }, { from: 'gr-f', to: 'gr-g' }, { from: 'gr-e', to: 'gr-g', port: 'gain' }, { from: 'gr-g', to: 'gr-a' }, { from: 'ga', to: 'gr-a', port: 'gain' }, { from: 'gr-a', to: 'gr-b' }, { from: 'gb', to: 'gr-b', port: 'gain' }, { from: 'gr-b', to: 'sum' },
    { from: 'tone', to: 't>th-f' }, { from: 't>th-f', to: 'th-f', port: 'freq' }, { from: 'tone', to: 't>bo-f' }, { from: 't>bo-f', to: 'bo-f', port: 'freq' }, { from: 'tone', to: 't>ct-f' }, { from: 't>ct-f', to: 'ct-f', port: 'freq' }, { from: 'tone', to: 't>r1-d' }, { from: 't>r1-d', to: 'r1-d', port: 'time' }, { from: 'tone', to: 't>gr-f' }, { from: 't>gr-f', to: 'gr-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>bo-f' }, { from: 'd1>bo-f', to: 'bo-f', port: 'freq' }, { from: 'd1', to: 'd1>gr-b' }, { from: 'd1>gr-b', to: 'gr-b', port: 'gain' }, { from: 'd1', to: 'd1>n2' }, { from: 'd1>n2', to: 'n2', port: 'rate' }, { from: 'd1', to: 'd1>n3' }, { from: 'd1>n3', to: 'n3', port: 'rate' },
    { from: 'd2', to: 'd2>r1-d' }, { from: 'd2>r1-d', to: 'r1-d', port: 'time' }, { from: 'd2', to: 'd2>ct-f' }, { from: 'd2>ct-f', to: 'ct-f', port: 'freq' }, { from: 'd2', to: 'd2>sum' }, { from: 'd2>sum', to: 'sum', port: 'gain' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — RAIL LAID': { group: 'FENCES', project: 'dino', name: 'A split log laid onto its posts (one end, then the other)', kind: 'perc', dur: 0.35, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'cr-f', type: 'filter', name: 'one end touches', ftype: 'bandpass', freq: 1500, Q: 0.55 },
    { id: 'cr-g', type: 'gain', name: 'one end touches', gain: 0 },
    { id: 'cr-e', type: 'env', name: 'one end touches', peak: 1, attack: 0, decay: 0.045, sustain: 0 },
    { id: 'r1-f', type: 'filter', name: 'its repeat', ftype: 'bandpass', freq: 2400, Q: 0.7 },
    { id: 'r1-g', type: 'gain', name: 'its repeat', gain: 0 },
    { id: 'r1-e', type: 'env', name: 'its repeat', peak: 0.45, attack: 0, decay: 0.02, sustain: 0 },
    { id: 'r1-d', type: 'delay', name: 'its repeat, how late', time: 0.0055, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'kn-f', type: 'filter', name: 'dry knock', ftype: 'bandpass', freq: 560, Q: 0.9 },
    { id: 'kn-g', type: 'gain', name: 'dry knock', gain: 0 },
    { id: 'kn-e', type: 'env', name: 'dry knock', peak: 2.1, attack: 0, decay: 0.15, sustain: 0 },
    { id: 'th-f', type: 'filter', name: 'the weight of the log', ftype: 'lowpass', freq: 210, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'the weight of the log', gain: 0 },
    { id: 'th-e', type: 'env', name: 'the weight of the log', peak: 1.4, attack: 0, decay: 0.18, sustain: 0 },
    { id: 'e2-f', type: 'filter', name: 'the other end comes down', ftype: 'bandpass', freq: 760, Q: 0.7 },
    { id: 'e2-g', type: 'gain', name: 'the other end comes down', gain: 0 },
    { id: 'e2-e', type: 'env', name: 'the other end comes down', peak: 1.2, attack: 0, decay: 0.12, sustain: 0 },
    { id: 'e2-s', type: 'gain', name: 'the other end comes down', gain: 0.6 },
    { id: 'e2-d', type: 'delay', name: 'the other end comes down, how late', time: 0.046, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'c2-f', type: 'filter', name: 'and touches', ftype: 'bandpass', freq: 1900, Q: 0.6 },
    { id: 'c2-g', type: 'gain', name: 'and touches', gain: 0 },
    { id: 'c2-e', type: 'env', name: 'and touches', peak: 0.6, attack: 0, decay: 0.035, sustain: 0 },
    { id: 'c2-s', type: 'gain', name: 'and touches', gain: 0.6 },
    { id: 'c2-d', type: 'delay', name: 'and touches, how late', time: 0.047, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'ru-f', type: 'filter', name: 'bark on bark', ftype: 'bandpass', freq: 2600, Q: 0.5 },
    { id: 'ru-g', type: 'gain', name: 'bark on bark', gain: 0 },
    { id: 'ru-e', type: 'env', name: 'bark on bark', peak: 0.13, attack: 0.01, decay: 0.12, sustain: 0, floor: 0.0013, delay: 0.004 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>cr-f', type: 'math', name: 'tone moves it', mul: 420 },
    { id: 't>kn-f', type: 'math', name: 'tone moves it', mul: 150 },
    { id: 't>th-f', type: 'math', name: 'tone moves it', mul: 35 },
    { id: 't>r1-d', type: 'math', name: 'tone moves it', mul: 0.0022 },
    { id: 't>e2-f', type: 'math', name: 'tone moves it', mul: -190 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.3 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>e2-d', type: 'math', name: 'the throw moves it', mul: 0.026 },
    { id: 'd1>c2-d', type: 'math', name: 'the throw moves it', mul: 0.026 },
    { id: 'd2', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 1.1, rate: 1, level: 1 },
    { id: 'd2>e2-s', type: 'math', name: 'the throw moves it', mul: 0.35 },
    { id: 'd2>c2-s', type: 'math', name: 'the throw moves it', mul: 0.35 },
    { id: 'd3', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.8, rate: 1, level: 1 },
    { id: 'd3>kn-f', type: 'math', name: 'the throw moves it', mul: 70 },
    { id: 'd3>cr-f', type: 'math', name: 'the throw moves it', mul: 250 },
    { id: 'd3>n', type: 'math', name: 'the throw moves it', mul: 0.1 },
    { id: 'd3>n2', type: 'math', name: 'the throw moves it', mul: 0.12 },
    { id: 'd4', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 1.2, rate: 1, level: 1 },
    { id: 'd4>sum', type: 'math', name: 'the throw moves it', mul: 0.38 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 6500, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.08 },
    { id: 'out', type: 'out', name: 'output', gain: 0.45 },
  ], cables: [
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 'n2', to: 'r1-f' }, { from: 'r1-f', to: 'r1-g' }, { from: 'r1-e', to: 'r1-g', port: 'gain' }, { from: 'r1-g', to: 'r1-d' }, { from: 'r1-d', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'n3', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'sum' },
    { from: 'n3', to: 'e2-f' }, { from: 'e2-f', to: 'e2-g' }, { from: 'e2-e', to: 'e2-g', port: 'gain' }, { from: 'e2-g', to: 'e2-s' }, { from: 'e2-s', to: 'e2-d' }, { from: 'e2-d', to: 'sum' },
    { from: 'n', to: 'c2-f' }, { from: 'c2-f', to: 'c2-g' }, { from: 'c2-e', to: 'c2-g', port: 'gain' }, { from: 'c2-g', to: 'c2-s' }, { from: 'c2-s', to: 'c2-d' }, { from: 'c2-d', to: 'sum' },
    { from: 'n2', to: 'ru-f' }, { from: 'ru-f', to: 'ru-g' }, { from: 'ru-e', to: 'ru-g', port: 'gain' }, { from: 'ru-g', to: 'sum' },
    { from: 'tone', to: 't>cr-f' }, { from: 't>cr-f', to: 'cr-f', port: 'freq' }, { from: 'tone', to: 't>kn-f' }, { from: 't>kn-f', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't>th-f' }, { from: 't>th-f', to: 'th-f', port: 'freq' }, { from: 'tone', to: 't>r1-d' }, { from: 't>r1-d', to: 'r1-d', port: 'time' }, { from: 'tone', to: 't>e2-f' }, { from: 't>e2-f', to: 'e2-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>e2-d' }, { from: 'd1>e2-d', to: 'e2-d', port: 'time' }, { from: 'd1', to: 'd1>c2-d' }, { from: 'd1>c2-d', to: 'c2-d', port: 'time' },
    { from: 'd2', to: 'd2>e2-s' }, { from: 'd2>e2-s', to: 'e2-s', port: 'gain' }, { from: 'd2', to: 'd2>c2-s' }, { from: 'd2>c2-s', to: 'c2-s', port: 'gain' },
    { from: 'd3', to: 'd3>kn-f' }, { from: 'd3>kn-f', to: 'kn-f', port: 'freq' }, { from: 'd3', to: 'd3>cr-f' }, { from: 'd3>cr-f', to: 'cr-f', port: 'freq' }, { from: 'd3', to: 'd3>n' }, { from: 'd3>n', to: 'n', port: 'rate' }, { from: 'd3', to: 'd3>n2' }, { from: 'd3>n2', to: 'n2', port: 'rate' },
    { from: 'd4', to: 'd4>sum' }, { from: 'd4>sum', to: 'sum', port: 'gain' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — PIECE DOWN': { group: 'FENCES', project: 'dino', name: 'A piece of the fence pulled apart and dropped in a heap', kind: 'perc', dur: 1.1, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'cr-f', type: 'filter', name: 'wrenched loose', ftype: 'bandpass', freq: 1450, Q: 0.5 },
    { id: 'cr-g', type: 'gain', name: 'wrenched loose', gain: 0 },
    { id: 'cr-e1', type: 'env', name: 'wrenched loose', peak: 1, attack: 0, decay: 0.05, sustain: 0 },
    { id: 'cr-e2', type: 'env', name: 'wrenched loose', peak: 0.55, attack: 0, decay: 0.035, sustain: 0, delay: 0.031 },
    { id: 'cr-e3', type: 'env', name: 'wrenched loose', peak: 0.6, attack: 0, decay: 0.04, sustain: 0, delay: 0.085 },
    { id: 't1', type: 'noise', name: 'fibres', freq: 53, steps: 1, loopLen: 1.3, rate: 1, level: 1 },
    { id: 't2', type: 'noise', name: 'fibres', freq: 37, steps: 1, loopLen: 0.8, rate: 1, level: 1 },
    { id: 'te-f', type: 'filter', name: 'wood dragged off wood', ftype: 'bandpass', freq: 900, Q: 0.8 },
    { id: 'te-g', type: 'gain', name: 'wood dragged off wood', gain: 0 },
    { id: 'te-e', type: 'env', name: 'wood dragged off wood', peak: 0.75, attack: 0.004, decay: 0.3, sustain: 0, floor: 0.015 },
    { id: 'k1-f', type: 'filter', name: 'logs knock together', ftype: 'bandpass', freq: 520, Q: 0.8 },
    { id: 'k1-g', type: 'gain', name: 'logs knock together', gain: 0 },
    { id: 'k1-e1', type: 'env', name: 'logs knock together', peak: 1.6, attack: 0, decay: 0.13, sustain: 0 },
    { id: 'k1-e2', type: 'env', name: 'logs knock together', peak: 1.8, attack: 0, decay: 0.16, sustain: 0, delay: 0.18 },
    { id: 'k1-e3', type: 'env', name: 'logs knock together', peak: 1.4, attack: 0, decay: 0.14, sustain: 0, delay: 0.32 },
    { id: 'k1-e4', type: 'env', name: 'logs knock together', peak: 0.9, attack: 0, decay: 0.12, sustain: 0, delay: 0.51 },
    { id: 'k1-d', type: 'delay', name: 'logs knock together, how late', time: 0.022, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'k2-f', type: 'filter', name: 'and roll', ftype: 'bandpass', freq: 1150, Q: 0.7 },
    { id: 'k2-g', type: 'gain', name: 'and roll', gain: 0 },
    { id: 'k2-e1', type: 'env', name: 'and roll', peak: 0.7, attack: 0, decay: 0.06, sustain: 0, delay: 0.12 },
    { id: 'k2-e2', type: 'env', name: 'and roll', peak: 0.7, attack: 0, decay: 0.06, sustain: 0, delay: 0.25 },
    { id: 'k2-e3', type: 'env', name: 'and roll', peak: 0.55, attack: 0, decay: 0.055, sustain: 0, delay: 0.4 },
    { id: 'k2-e4', type: 'env', name: 'and roll', peak: 0.35, attack: 0, decay: 0.05, sustain: 0, delay: 0.6 },
    { id: 'k2-d', type: 'delay', name: 'and roll, how late', time: 0.03, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'th-f', type: 'filter', name: 'onto the ground', ftype: 'lowpass', freq: 170, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'onto the ground', gain: 0 },
    { id: 'th-e1', type: 'env', name: 'onto the ground', peak: 1, attack: 0, decay: 0.16, sustain: 0 },
    { id: 'th-e2', type: 'env', name: 'onto the ground', peak: 2.1, attack: 0.002, decay: 0.36, sustain: 0, delay: 0.2 },
    { id: 'th-e3', type: 'env', name: 'onto the ground', peak: 1.6, attack: 0.002, decay: 0.3, sustain: 0, delay: 0.34 },
    { id: 'th-e4', type: 'env', name: 'onto the ground', peak: 0.8, attack: 0.002, decay: 0.24, sustain: 0, delay: 0.52 },
    { id: 'th-d', type: 'delay', name: 'onto the ground, how late', time: 0.01, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'ro', type: 'noise', name: 'rough', freq: 59, steps: 1, loopLen: 1, rate: 1, level: 0.6 },
    { id: 'dr-f', type: 'filter', name: 'log dragged over log', ftype: 'bandpass', freq: 1050, Q: 0.6 },
    { id: 'dr-g', type: 'gain', name: 'log dragged over log', gain: 0 },
    { id: 'dr-e1', type: 'env', name: 'log dragged over log', peak: 0.5, attack: 0.006, decay: 0.42, sustain: 0, floor: 0.01 },
    { id: 'dr-e2', type: 'env', name: 'log dragged over log', peak: 0.3, attack: 0.02, decay: 0.3, sustain: 0, floor: 0.006, delay: 0.22 },
    { id: 'dr-a', type: 'gain', name: 'log dragged over log', gain: 0.5 },
    { id: 'ga', type: 'noise', name: 'leaves and grit', freq: 97, steps: 1, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'se-f', type: 'filter', name: 'the heap settles', ftype: 'bandpass', freq: 2400, Q: 0.5 },
    { id: 'se-g', type: 'gain', name: 'the heap settles', gain: 0 },
    { id: 'se-e', type: 'env', name: 'the heap settles', peak: 0.3, attack: 0.05, decay: 0.6, sustain: 0, floor: 0.003, delay: 0.2 },
    { id: 'se-a', type: 'gain', name: 'the heap settles', gain: 0.4 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>cr-f', type: 'math', name: 'tone moves it', mul: 380 },
    { id: 't>k1-f', type: 'math', name: 'tone moves it', mul: 110 },
    { id: 't>k2-f', type: 'math', name: 'tone moves it', mul: -260 },
    { id: 't>k1-d', type: 'math', name: 'tone moves it', mul: 0.02 },
    { id: 't>t1', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.2 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>k2-d', type: 'math', name: 'the throw moves it', mul: 0.026 },
    { id: 'd1>k1-f', type: 'math', name: 'the throw moves it', mul: 60 },
    { id: 'd2', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 1.1, rate: 1, level: 1 },
    { id: 'd2>th-d', type: 'math', name: 'the throw moves it', mul: 0.009 },
    { id: 'd2>dr-f', type: 'math', name: 'the throw moves it', mul: 250 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 5500, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.1 },
    { id: 'out', type: 'out', name: 'output', gain: 0.5 },
  ], cables: [
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e1', to: 'cr-g', port: 'gain' }, { from: 'cr-e2', to: 'cr-g', port: 'gain' }, { from: 'cr-e3', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 't1', to: 'te-f' }, { from: 't2', to: 'te-f' }, { from: 'te-f', to: 'te-g' }, { from: 'te-e', to: 'te-g', port: 'gain' }, { from: 'te-g', to: 'sum' },
    { from: 'n2', to: 'k1-f' }, { from: 'k1-f', to: 'k1-g' }, { from: 'k1-e1', to: 'k1-g', port: 'gain' }, { from: 'k1-e2', to: 'k1-g', port: 'gain' }, { from: 'k1-e3', to: 'k1-g', port: 'gain' }, { from: 'k1-e4', to: 'k1-g', port: 'gain' }, { from: 'k1-g', to: 'k1-d' }, { from: 'k1-d', to: 'sum' },
    { from: 'n3', to: 'k2-f' }, { from: 'k2-f', to: 'k2-g' }, { from: 'k2-e1', to: 'k2-g', port: 'gain' }, { from: 'k2-e2', to: 'k2-g', port: 'gain' }, { from: 'k2-e3', to: 'k2-g', port: 'gain' }, { from: 'k2-e4', to: 'k2-g', port: 'gain' }, { from: 'k2-g', to: 'k2-d' }, { from: 'k2-d', to: 'sum' },
    { from: 'n3', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e1', to: 'th-g', port: 'gain' }, { from: 'th-e2', to: 'th-g', port: 'gain' }, { from: 'th-e3', to: 'th-g', port: 'gain' }, { from: 'th-e4', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'th-d' }, { from: 'th-d', to: 'sum' },
    { from: 'n2', to: 'dr-f' }, { from: 'dr-f', to: 'dr-g' }, { from: 'dr-e1', to: 'dr-g', port: 'gain' }, { from: 'dr-e2', to: 'dr-g', port: 'gain' }, { from: 'dr-g', to: 'dr-a' }, { from: 'ro', to: 'dr-a', port: 'gain' }, { from: 'dr-a', to: 'sum' },
    { from: 'n', to: 'se-f' }, { from: 'se-f', to: 'se-g' }, { from: 'se-e', to: 'se-g', port: 'gain' }, { from: 'se-g', to: 'se-a' }, { from: 'ga', to: 'se-a', port: 'gain' }, { from: 'se-a', to: 'sum' },
    { from: 'tone', to: 't>cr-f' }, { from: 't>cr-f', to: 'cr-f', port: 'freq' }, { from: 'tone', to: 't>k1-f' }, { from: 't>k1-f', to: 'k1-f', port: 'freq' }, { from: 'tone', to: 't>k2-f' }, { from: 't>k2-f', to: 'k2-f', port: 'freq' }, { from: 'tone', to: 't>k1-d' }, { from: 't>k1-d', to: 'k1-d', port: 'time' }, { from: 'tone', to: 't>t1' }, { from: 't>t1', to: 't1', port: 'rate' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>k2-d' }, { from: 'd1>k2-d', to: 'k2-d', port: 'time' }, { from: 'd1', to: 'd1>k1-f' }, { from: 'd1>k1-f', to: 'k1-f', port: 'freq' },
    { from: 'd2', to: 'd2>th-d' }, { from: 'd2>th-d', to: 'th-d', port: 'time' }, { from: 'd2', to: 'd2>dr-f' }, { from: 'd2>dr-f', to: 'dr-f', port: 'freq' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — GATE OPENS': { group: 'FENCES', project: 'dino', name: 'A gate of rails swung open by hand (the knock as it stops: 0.87 s)', kind: 'perc', dur: 1.15, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'sp', type: 'env', name: 'how fast the leaf goes', peak: 1, attack: 0.42, decay: 0.447, sustain: 0, attackCurve: 'lin', floor: 0.5 },
    { id: 'st', type: 'noise', name: 'stick and slip', freq: 61, steps: 1, loopLen: 1.3, rate: 0.5, level: 1 },
    { id: 's2', type: 'noise', name: 'smaller catches between', freq: 107, steps: 1, loopLen: 1, rate: 0.5, level: 0.45 },
    { id: 'ji', type: 'noise', name: 'never evenly', freq: 13, steps: 1, loopLen: 1.3, rate: 1, level: 0.16 },
    { id: 'sr', type: 'math', name: 'quicker as it swings', mul: 0.7 },
    { id: 'ck-f', type: 'filter', name: 'creak of wood on wood', ftype: 'bandpass', freq: 410, Q: 3.2 },
    { id: 'ck-g', type: 'gain', name: 'creak of wood on wood', gain: 0 },
    { id: 'ck-e1', type: 'env', name: 'creak of wood on wood', peak: 2.5, attack: 0.06, decay: 0.32, sustain: 0, attackCurve: 'lin', floor: 0.3, delay: 0.01 },
    { id: 'ck-e2', type: 'env', name: 'creak of wood on wood', peak: 1.7, attack: 0.14, decay: 0.3, sustain: 0, attackCurve: 'lin', floor: 0.2, delay: 0.42 },
    { id: 'ck-s', type: 'gain', name: 'creak of wood on wood', gain: 0.8 },
    { id: 'c2-f', type: 'filter', name: 'creak, its upper part', ftype: 'bandpass', freq: 1150, Q: 3 },
    { id: 'c2-g', type: 'gain', name: 'creak, its upper part', gain: 0 },
    { id: 'c2-e1', type: 'env', name: 'creak, its upper part', peak: 1.75, attack: 0.06, decay: 0.32, sustain: 0, attackCurve: 'lin', floor: 0.21, delay: 0.01 },
    { id: 'c2-e2', type: 'env', name: 'creak, its upper part', peak: 1.19, attack: 0.14, decay: 0.3, sustain: 0, attackCurve: 'lin', floor: 0.14, delay: 0.42 },
    { id: 'c2-s', type: 'gain', name: 'creak, its upper part', gain: 0.8 },
    { id: 'ro', type: 'noise', name: 'rough', freq: 61, steps: 1, loopLen: 1, rate: 1, level: 0.55 },
    { id: 'rp', type: 'noise', name: 'rough', freq: 17, steps: 1, loopLen: 1.3, rate: 1, level: 0.45 },
    { id: 'dr-f', type: 'filter', name: 'the drag of it', ftype: 'bandpass', freq: 750, Q: 0.5 },
    { id: 'dr-g', type: 'gain', name: 'the drag of it, as fast as it goes', gain: 0 },
    { id: 'dr-m', type: 'math', name: 'speed to loudness', mul: 0.26 },
    { id: 'dr-a', type: 'gain', name: 'rough', gain: 0.5 },
    { id: 'dr-b', type: 'gain', name: 'rough', gain: 0.6 },
    { id: 'ha-f', type: 'filter', name: 'let off its post', ftype: 'bandpass', freq: 800, Q: 0.7 },
    { id: 'ha-g', type: 'gain', name: 'let off its post', gain: 0 },
    { id: 'ha-e1', type: 'env', name: 'let off its post', peak: 0.9, attack: 0, decay: 0.045, sustain: 0 },
    { id: 'ha-e2', type: 'env', name: 'let off its post', peak: 0.5, attack: 0, decay: 0.035, sustain: 0, delay: 0.05 },
    { id: 'hb-f', type: 'filter', name: 'the leaf moves', ftype: 'lowpass', freq: 260, Q: 0.8 },
    { id: 'hb-g', type: 'gain', name: 'the leaf moves', gain: 0 },
    { id: 'hb-e', type: 'env', name: 'the leaf moves', peak: 1.1, attack: 0, decay: 0.09, sustain: 0 },
    { id: 'kn-f', type: 'filter', name: 'it comes to rest', ftype: 'bandpass', freq: 340, Q: 0.8 },
    { id: 'kn-g', type: 'gain', name: 'it comes to rest', gain: 0 },
    { id: 'kn-e1', type: 'env', name: 'it comes to rest', peak: 2.3, attack: 0, decay: 0.17, sustain: 0, delay: 0.867 },
    { id: 'kn-e2', type: 'env', name: 'it comes to rest', peak: 0.7, attack: 0, decay: 0.1, sustain: 0, delay: 0.952 },
    { id: 'kc-f', type: 'filter', name: 'wood on wood', ftype: 'bandpass', freq: 1050, Q: 0.6 },
    { id: 'kc-g', type: 'gain', name: 'wood on wood', gain: 0 },
    { id: 'kc-e1', type: 'env', name: 'wood on wood', peak: 0.7, attack: 0, decay: 0.04, sustain: 0, delay: 0.867 },
    { id: 'kc-e2', type: 'env', name: 'wood on wood', peak: 0.25, attack: 0, decay: 0.03, sustain: 0, delay: 0.954 },
    { id: 'th-f', type: 'filter', name: 'the weight of the leaf', ftype: 'lowpass', freq: 160, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'the weight of the leaf', gain: 0 },
    { id: 'th-e', type: 'env', name: 'the weight of the leaf', peak: 1.9, attack: 0, decay: 0.22, sustain: 0, delay: 0.867 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>ck-f', type: 'math', name: 'tone moves it', mul: 70 },
    { id: 't>c2-f', type: 'math', name: 'tone moves it', mul: 170 },
    { id: 't>st', type: 'math', name: 'tone moves it', mul: 0.14 },
    { id: 't>s2', type: 'math', name: 'tone moves it', mul: 0.1 },
    { id: 't>kn-f', type: 'math', name: 'tone moves it', mul: 50 },
    { id: 't>ha-f', type: 'math', name: 'tone moves it', mul: 170 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.3 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>ck-s', type: 'math', name: 'the throw moves it', mul: 0.2 },
    { id: 'd1>ck-f', type: 'math', name: 'the throw moves it', mul: 40 },
    { id: 'd2', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 1.1, rate: 1, level: 1 },
    { id: 'd2>c2-s', type: 'math', name: 'the throw moves it', mul: 0.25 },
    { id: 'd2>kc-f', type: 'math', name: 'the throw moves it', mul: 180 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 5000, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.08 },
    { id: 'out', type: 'out', name: 'output', gain: 0.5 },
  ], cables: [
    { from: 'sp', to: 'sr' }, { from: 'sr', to: 'st', port: 'rate' }, { from: 'sr', to: 's2', port: 'rate' }, { from: 'ji', to: 'st', port: 'rate' }, { from: 'ji', to: 's2', port: 'rate' },
    { from: 'st', to: 'ck-f' }, { from: 's2', to: 'ck-f' }, { from: 'ck-f', to: 'ck-g' }, { from: 'ck-e1', to: 'ck-g', port: 'gain' }, { from: 'ck-e2', to: 'ck-g', port: 'gain' }, { from: 'ck-g', to: 'ck-s' }, { from: 'ck-s', to: 'sum' },
    { from: 'st', to: 'c2-f' }, { from: 's2', to: 'c2-f' }, { from: 'c2-f', to: 'c2-g' }, { from: 'c2-e1', to: 'c2-g', port: 'gain' }, { from: 'c2-e2', to: 'c2-g', port: 'gain' }, { from: 'c2-g', to: 'c2-s' }, { from: 'c2-s', to: 'sum' },
    { from: 'n', to: 'dr-f' }, { from: 'dr-f', to: 'dr-g' }, { from: 'sp', to: 'dr-m' }, { from: 'dr-m', to: 'dr-g', port: 'gain' }, { from: 'dr-g', to: 'dr-a' }, { from: 'ro', to: 'dr-a', port: 'gain' }, { from: 'dr-a', to: 'dr-b' }, { from: 'rp', to: 'dr-b', port: 'gain' }, { from: 'dr-b', to: 'sum' },
    { from: 'n2', to: 'ha-f' }, { from: 'ha-f', to: 'ha-g' }, { from: 'ha-e1', to: 'ha-g', port: 'gain' }, { from: 'ha-e2', to: 'ha-g', port: 'gain' }, { from: 'ha-g', to: 'sum' },
    { from: 'n3', to: 'hb-f' }, { from: 'hb-f', to: 'hb-g' }, { from: 'hb-e', to: 'hb-g', port: 'gain' }, { from: 'hb-g', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e1', to: 'kn-g', port: 'gain' }, { from: 'kn-e2', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'n', to: 'kc-f' }, { from: 'kc-f', to: 'kc-g' }, { from: 'kc-e1', to: 'kc-g', port: 'gain' }, { from: 'kc-e2', to: 'kc-g', port: 'gain' }, { from: 'kc-g', to: 'sum' },
    { from: 'n3', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'sum' },
    { from: 'tone', to: 't>ck-f' }, { from: 't>ck-f', to: 'ck-f', port: 'freq' }, { from: 'tone', to: 't>c2-f' }, { from: 't>c2-f', to: 'c2-f', port: 'freq' }, { from: 'tone', to: 't>st' }, { from: 't>st', to: 'st', port: 'rate' }, { from: 'tone', to: 't>s2' }, { from: 't>s2', to: 's2', port: 'rate' }, { from: 'tone', to: 't>kn-f' }, { from: 't>kn-f', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't>ha-f' }, { from: 't>ha-f', to: 'ha-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>ck-s' }, { from: 'd1>ck-s', to: 'ck-s', port: 'gain' }, { from: 'd1', to: 'd1>ck-f' }, { from: 'd1>ck-f', to: 'ck-f', port: 'freq' },
    { from: 'd2', to: 'd2>c2-s' }, { from: 'd2>c2-s', to: 'c2-s', port: 'gain' }, { from: 'd2', to: 'd2>kc-f' }, { from: 'd2>kc-f', to: 'kc-f', port: 'freq' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — GATE SHUTS': { group: 'FENCES', project: 'dino', name: 'A gate of rails swung shut against its post (the knock: 0.87 s)', kind: 'perc', dur: 1.3, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'sp', type: 'env', name: 'how fast the leaf goes', peak: 1, attack: 0.42, decay: 0.447, sustain: 0, attackCurve: 'lin', floor: 0.5 },
    { id: 'st', type: 'noise', name: 'stick and slip', freq: 61, steps: 1, loopLen: 1.3, rate: 0.5, level: 1 },
    { id: 's2', type: 'noise', name: 'smaller catches between', freq: 107, steps: 1, loopLen: 1, rate: 0.5, level: 0.45 },
    { id: 'ji', type: 'noise', name: 'never evenly', freq: 13, steps: 1, loopLen: 1.3, rate: 1, level: 0.16 },
    { id: 'sr', type: 'math', name: 'quicker as it swings', mul: 0.7 },
    { id: 'ck-f', type: 'filter', name: 'creak of wood on wood', ftype: 'bandpass', freq: 410, Q: 3.2 },
    { id: 'ck-g', type: 'gain', name: 'creak of wood on wood', gain: 0 },
    { id: 'ck-e1', type: 'env', name: 'creak of wood on wood', peak: 1.6, attack: 0.1, decay: 0.36, sustain: 0, attackCurve: 'lin', floor: 0.19, delay: 0.02 },
    { id: 'ck-e2', type: 'env', name: 'creak of wood on wood', peak: 2, attack: 0.12, decay: 0.24, sustain: 0, attackCurve: 'lin', floor: 0.24, delay: 0.5 },
    { id: 'ck-s', type: 'gain', name: 'creak of wood on wood', gain: 0.8 },
    { id: 'c2-f', type: 'filter', name: 'creak, its upper part', ftype: 'bandpass', freq: 1150, Q: 3 },
    { id: 'c2-g', type: 'gain', name: 'creak, its upper part', gain: 0 },
    { id: 'c2-e1', type: 'env', name: 'creak, its upper part', peak: 1.12, attack: 0.1, decay: 0.36, sustain: 0, attackCurve: 'lin', floor: 0.13, delay: 0.02 },
    { id: 'c2-e2', type: 'env', name: 'creak, its upper part', peak: 1.4, attack: 0.12, decay: 0.24, sustain: 0, attackCurve: 'lin', floor: 0.17, delay: 0.5 },
    { id: 'c2-s', type: 'gain', name: 'creak, its upper part', gain: 0.8 },
    { id: 'ro', type: 'noise', name: 'rough', freq: 61, steps: 1, loopLen: 1, rate: 1, level: 0.55 },
    { id: 'rp', type: 'noise', name: 'rough', freq: 17, steps: 1, loopLen: 1.3, rate: 1, level: 0.45 },
    { id: 'dr-f', type: 'filter', name: 'the drag of it', ftype: 'bandpass', freq: 750, Q: 0.5 },
    { id: 'dr-g', type: 'gain', name: 'the drag of it, as fast as it goes', gain: 0 },
    { id: 'dr-m', type: 'math', name: 'speed to loudness', mul: 0.26 },
    { id: 'dr-a', type: 'gain', name: 'rough', gain: 0.5 },
    { id: 'dr-b', type: 'gain', name: 'rough', gain: 0.6 },
    { id: 'ha-f', type: 'filter', name: 'a hand on it', ftype: 'bandpass', freq: 700, Q: 0.7 },
    { id: 'ha-g', type: 'gain', name: 'a hand on it', gain: 0 },
    { id: 'ha-e', type: 'env', name: 'a hand on it', peak: 0.6, attack: 0, decay: 0.04, sustain: 0 },
    { id: 'hb-f', type: 'filter', name: 'the leaf moves', ftype: 'lowpass', freq: 260, Q: 0.8 },
    { id: 'hb-g', type: 'gain', name: 'the leaf moves', gain: 0 },
    { id: 'hb-e', type: 'env', name: 'the leaf moves', peak: 0.9, attack: 0, decay: 0.09, sustain: 0 },
    { id: 'cr-f', type: 'filter', name: 'against its post', ftype: 'bandpass', freq: 1350, Q: 0.55 },
    { id: 'cr-g', type: 'gain', name: 'against its post', gain: 0 },
    { id: 'cr-e', type: 'env', name: 'against its post', peak: 1.5, attack: 0, decay: 0.05, sustain: 0, delay: 0.867 },
    { id: 'r1-f', type: 'filter', name: 'its repeat', ftype: 'bandpass', freq: 2100, Q: 0.7 },
    { id: 'r1-g', type: 'gain', name: 'its repeat', gain: 0 },
    { id: 'r1-e', type: 'env', name: 'its repeat', peak: 0.6, attack: 0, decay: 0.026, sustain: 0, delay: 0.8725 },
    { id: 'kn-f', type: 'filter', name: 'the knock', ftype: 'bandpass', freq: 470, Q: 0.9 },
    { id: 'kn-g', type: 'gain', name: 'the knock', gain: 0 },
    { id: 'kn-e1', type: 'env', name: 'the knock', peak: 2.9, attack: 0, decay: 0.18, sustain: 0, delay: 0.867 },
    { id: 'kn-e2', type: 'env', name: 'the knock', peak: 1, attack: 0, decay: 0.12, sustain: 0, delay: 0.945 },
    { id: 'kn-e3', type: 'env', name: 'the knock', peak: 0.4, attack: 0, decay: 0.09, sustain: 0, delay: 1.002 },
    { id: 'th-f', type: 'filter', name: 'the post takes it', ftype: 'lowpass', freq: 170, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'the post takes it', gain: 0 },
    { id: 'th-e1', type: 'env', name: 'the post takes it', peak: 2.3, attack: 0, decay: 0.22, sustain: 0, delay: 0.867 },
    { id: 'th-e2', type: 'env', name: 'the post takes it', peak: 0.6, attack: 0, decay: 0.1, sustain: 0, delay: 0.946 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>ck-f', type: 'math', name: 'tone moves it', mul: 70 },
    { id: 't>c2-f', type: 'math', name: 'tone moves it', mul: 170 },
    { id: 't>st', type: 'math', name: 'tone moves it', mul: 0.14 },
    { id: 't>s2', type: 'math', name: 'tone moves it', mul: 0.1 },
    { id: 't>cr-f', type: 'math', name: 'tone moves it', mul: 330 },
    { id: 't>kn-f', type: 'math', name: 'tone moves it', mul: 80 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.3 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>ck-s', type: 'math', name: 'the throw moves it', mul: 0.2 },
    { id: 'd1>ck-f', type: 'math', name: 'the throw moves it', mul: 40 },
    { id: 'd2', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 1.1, rate: 1, level: 1 },
    { id: 'd2>c2-s', type: 'math', name: 'the throw moves it', mul: 0.25 },
    { id: 'd2>cr-f', type: 'math', name: 'the throw moves it', mul: 200 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 6000, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.09 },
    { id: 'out', type: 'out', name: 'output', gain: 0.5 },
  ], cables: [
    { from: 'sp', to: 'sr' }, { from: 'sr', to: 'st', port: 'rate' }, { from: 'sr', to: 's2', port: 'rate' }, { from: 'ji', to: 'st', port: 'rate' }, { from: 'ji', to: 's2', port: 'rate' },
    { from: 'st', to: 'ck-f' }, { from: 's2', to: 'ck-f' }, { from: 'ck-f', to: 'ck-g' }, { from: 'ck-e1', to: 'ck-g', port: 'gain' }, { from: 'ck-e2', to: 'ck-g', port: 'gain' }, { from: 'ck-g', to: 'ck-s' }, { from: 'ck-s', to: 'sum' },
    { from: 'st', to: 'c2-f' }, { from: 's2', to: 'c2-f' }, { from: 'c2-f', to: 'c2-g' }, { from: 'c2-e1', to: 'c2-g', port: 'gain' }, { from: 'c2-e2', to: 'c2-g', port: 'gain' }, { from: 'c2-g', to: 'c2-s' }, { from: 'c2-s', to: 'sum' },
    { from: 'n', to: 'dr-f' }, { from: 'dr-f', to: 'dr-g' }, { from: 'sp', to: 'dr-m' }, { from: 'dr-m', to: 'dr-g', port: 'gain' }, { from: 'dr-g', to: 'dr-a' }, { from: 'ro', to: 'dr-a', port: 'gain' }, { from: 'dr-a', to: 'dr-b' }, { from: 'rp', to: 'dr-b', port: 'gain' }, { from: 'dr-b', to: 'sum' },
    { from: 'n2', to: 'ha-f' }, { from: 'ha-f', to: 'ha-g' }, { from: 'ha-e', to: 'ha-g', port: 'gain' }, { from: 'ha-g', to: 'sum' },
    { from: 'n3', to: 'hb-f' }, { from: 'hb-f', to: 'hb-g' }, { from: 'hb-e', to: 'hb-g', port: 'gain' }, { from: 'hb-g', to: 'sum' },
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 'n2', to: 'r1-f' }, { from: 'r1-f', to: 'r1-g' }, { from: 'r1-e', to: 'r1-g', port: 'gain' }, { from: 'r1-g', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e1', to: 'kn-g', port: 'gain' }, { from: 'kn-e2', to: 'kn-g', port: 'gain' }, { from: 'kn-e3', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'n3', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e1', to: 'th-g', port: 'gain' }, { from: 'th-e2', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'sum' },
    { from: 'tone', to: 't>ck-f' }, { from: 't>ck-f', to: 'ck-f', port: 'freq' }, { from: 'tone', to: 't>c2-f' }, { from: 't>c2-f', to: 'c2-f', port: 'freq' }, { from: 'tone', to: 't>st' }, { from: 't>st', to: 'st', port: 'rate' }, { from: 'tone', to: 't>s2' }, { from: 't>s2', to: 's2', port: 'rate' }, { from: 'tone', to: 't>cr-f' }, { from: 't>cr-f', to: 'cr-f', port: 'freq' }, { from: 'tone', to: 't>kn-f' }, { from: 't>kn-f', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>ck-s' }, { from: 'd1>ck-s', to: 'ck-s', port: 'gain' }, { from: 'd1', to: 'd1>ck-f' }, { from: 'd1>ck-f', to: 'ck-f', port: 'freq' },
    { from: 'd2', to: 'd2>c2-s' }, { from: 'd2>c2-s', to: 'c2-s', port: 'gain' }, { from: 'd2', to: 'd2>cr-f' }, { from: 'd2>cr-f', to: 'cr-f', port: 'freq' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — PLANNING FROM ABOVE (SLICE 3): the light a fence is planned in. Of one family with THE LIGHT above (the card, the beam, the inventory): more
  //  breath than note, a little shimmer, soft low notes that swell and never strike, the same few notes (C and G). The two long ones move as the view moves:
  //  1.7 s up, 1.45 s down (mathozoic-island/src/above.js EYE). POST MARKED comes many times in a row: it throws dice of its own, and turns with tone too if it is handed one.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — PLAN OPENS': { group: 'LIGHT', project: 'dino', name: 'Planning opens: the view rises over the base (1.7 s)', kind: 'perc', dur: 2, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'pa-f', type: 'filter', name: 'the panel draws itself', ftype: 'bandpass', freq: 900, Q: 1.1, freqEnd: 3000, glide: 0.24 },
    { id: 'pa-g', type: 'gain', name: 'the panel draws itself', gain: 0 },
    { id: 'pa-e', type: 'env', name: 'the panel draws itself', peak: 1, attack: 0.09, decay: 0.3, sustain: 0, attackCurve: 'lin', floor: 0.03 },
    { id: 'br-f', type: 'filter', name: 'the air as the view rises', ftype: 'bandpass', freq: 230, Q: 0.8, freqEnd: 2500, glide: 1.4 },
    { id: 'br-g', type: 'gain', name: 'the air as the view rises', gain: 0 },
    { id: 'br-e', type: 'env', name: 'the air as the view rises', peak: 1.9, attack: 0.68, decay: 1.25, sustain: 0, attackCurve: 'lin', floor: 0.038 },
    { id: 'lo-o', type: 'osc', name: 'low C, up an octave', wave: 'sine', freq: 130.8, freqMod: 1, level: 1 },
    { id: 'lo-g', type: 'gain', name: 'low C, up an octave', gain: 0 },
    { id: 'lo-e', type: 'env', name: 'low C, up an octave', peak: 0.15, attack: 0.6, decay: 1.1, sustain: 0, attackCurve: 'lin', floor: 0.0018 },
    { id: 'lo-b', type: 'env', name: 'low C, up an octave bends', peak: 130.8, attack: 1.45, decay: 0.01, sustain: 1, attackCurve: 'lin', release: 0.02, hold: 0.25 },
    { id: 'hi-o', type: 'osc', name: 'the C over it', wave: 'sine', freq: 261.6, freqMod: 1, level: 1 },
    { id: 'hi-g', type: 'gain', name: 'the C over it', gain: 0 },
    { id: 'hi-e', type: 'env', name: 'the C over it', peak: 0.1, attack: 0.65, decay: 1.1, sustain: 0, attackCurve: 'lin', floor: 0.0012, delay: 0.05 },
    { id: 'hi-b', type: 'env', name: 'the C over it bends', peak: 261.6, attack: 1.4, decay: 0.01, sustain: 1, attackCurve: 'lin', delay: 0.05, release: 0.02, hold: 0.35 },
    { id: 'sh', type: 'gain', name: 'shimmer', gain: 0.32 },
    { id: 'x1-r', type: 'noise', name: 'trembling', freq: 19, steps: 1, loopLen: 1, rate: 1, level: 0.95 },
    { id: 'x1-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x1-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 2093, level: 1 },
    { id: 'x1-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x1-e1', type: 'env', name: 'shimmer', peak: 0.4, attack: 0.1, decay: 0.4, sustain: 0, attackCurve: 'lin', floor: 0.0048 },
    { id: 'x1-e2', type: 'env', name: 'shimmer', peak: 0.5, attack: 0.45, decay: 0.7, sustain: 0, attackCurve: 'lin', floor: 0.006, delay: 0.6 },
    { id: 'x1-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x2-r', type: 'noise', name: 'trembling', freq: 23, steps: 1, loopLen: 1.3, rate: 1, level: 0.95 },
    { id: 'x2-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x2-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 3136, level: 1 },
    { id: 'x2-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x2-e1', type: 'env', name: 'shimmer', peak: 0.32, attack: 0.1, decay: 0.4, sustain: 0, attackCurve: 'lin', floor: 0.0038, delay: 0.03 },
    { id: 'x2-e2', type: 'env', name: 'shimmer', peak: 0.4, attack: 0.45, decay: 0.7, sustain: 0, attackCurve: 'lin', floor: 0.0048, delay: 0.63 },
    { id: 'x2-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x3-r', type: 'noise', name: 'trembling', freq: 31, steps: 1, loopLen: 0.7, rate: 1, level: 0.95 },
    { id: 'x3-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x3-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 4186, level: 1 },
    { id: 'x3-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x3-e1', type: 'env', name: 'shimmer', peak: 0.22, attack: 0.1, decay: 0.4, sustain: 0, attackCurve: 'lin', floor: 0.0026, delay: 0.06 },
    { id: 'x3-e2', type: 'env', name: 'shimmer', peak: 0.275, attack: 0.45, decay: 0.7, sustain: 0, attackCurve: 'lin', floor: 0.0033, delay: 0.66 },
    { id: 'x3-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7500, Q: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.12 },
  ], cables: [
    { from: 'n', to: 'pa-f' }, { from: 'pa-f', to: 'pa-g' }, { from: 'pa-e', to: 'pa-g', port: 'gain' }, { from: 'pa-g', to: 'sum' },
    { from: 'n', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'lo-o', to: 'lo-g' }, { from: 'lo-e', to: 'lo-g', port: 'gain' }, { from: 'lo-b', to: 'lo-o', port: 'freq' }, { from: 'lo-g', to: 'sum' },
    { from: 'hi-o', to: 'hi-g' }, { from: 'hi-e', to: 'hi-g', port: 'gain' }, { from: 'hi-b', to: 'hi-o', port: 'freq' }, { from: 'hi-g', to: 'sum' },
    { from: 'sh', to: 'sum' },
    { from: 'x1-r', to: 'x1-l' },
    { from: 'x1-o', to: 'x1-g' }, { from: 'x1-e1', to: 'x1-g', port: 'gain' }, { from: 'x1-e2', to: 'x1-g', port: 'gain' }, { from: 'x1-g', to: 'x1-t' }, { from: 'x1-l', to: 'x1-t', port: 'gain' }, { from: 'x1-t', to: 'sh' },
    { from: 'x2-r', to: 'x2-l' },
    { from: 'x2-o', to: 'x2-g' }, { from: 'x2-e1', to: 'x2-g', port: 'gain' }, { from: 'x2-e2', to: 'x2-g', port: 'gain' }, { from: 'x2-g', to: 'x2-t' }, { from: 'x2-l', to: 'x2-t', port: 'gain' }, { from: 'x2-t', to: 'sh' },
    { from: 'x3-r', to: 'x3-l' },
    { from: 'x3-o', to: 'x3-g' }, { from: 'x3-e1', to: 'x3-g', port: 'gain' }, { from: 'x3-e2', to: 'x3-g', port: 'gain' }, { from: 'x3-g', to: 'x3-t' }, { from: 'x3-l', to: 'x3-t', port: 'gain' }, { from: 'x3-t', to: 'sh' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  'DINO — PLAN SHUTS': { group: 'LIGHT', project: 'dino', name: 'Planning shuts: the view comes down to where you stood (1.45 s)', kind: 'perc', dur: 1.8, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'br-f', type: 'filter', name: 'the air as the view comes down', ftype: 'bandpass', freq: 2500, Q: 0.8, freqEnd: 250, glide: 1.25 },
    { id: 'br-g', type: 'gain', name: 'the air as the view comes down', gain: 0 },
    { id: 'br-e1', type: 'env', name: 'the air as the view comes down', peak: 1, attack: 0.06, decay: 0.45, sustain: 0, attackCurve: 'lin', floor: 0.03 },
    { id: 'br-e2', type: 'env', name: 'the air as the view comes down', peak: 1.75, attack: 0.5, decay: 1, sustain: 0, attackCurve: 'lin', floor: 0.052, delay: 0.08 },
    { id: 'se-f', type: 'filter', name: 'and settles', ftype: 'bandpass', freq: 330, Q: 0.7 },
    { id: 'se-g', type: 'gain', name: 'and settles', gain: 0 },
    { id: 'se-e', type: 'env', name: 'and settles', peak: 1.1, attack: 0.36, decay: 0.42, sustain: 0, attackCurve: 'lin', floor: 0.033, delay: 1 },
    { id: 'lo-o', type: 'osc', name: 'the C, down an octave', wave: 'sine', freq: 523.25, freqMod: 1, level: 1 },
    { id: 'lo-g', type: 'gain', name: 'the C, down an octave', gain: 0 },
    { id: 'lo-e', type: 'env', name: 'the C, down an octave', peak: 0.14, attack: 0.45, decay: 0.95, sustain: 0, attackCurve: 'lin', floor: 0.0042 },
    { id: 'lo-b', type: 'env', name: 'the C, down an octave bends', peak: -261.6, attack: 1.2, decay: 0.2, sustain: 0, attackCurve: 'lin' },
    { id: 'g-o', type: 'osc', name: 'low G: down again', wave: 'sine', freq: 196, level: 1 },
    { id: 'g-g', type: 'gain', name: 'low G: down again', gain: 0 },
    { id: 'g-e', type: 'env', name: 'low G: down again', peak: 0.09, attack: 0.42, decay: 0.42, sustain: 0, attackCurve: 'lin', floor: 0.0011, delay: 0.95 },
    { id: 'sh', type: 'gain', name: 'shimmer', gain: 0.28 },
    { id: 'x1-r', type: 'noise', name: 'trembling', freq: 19, steps: 1, loopLen: 1, rate: 1, level: 0.95 },
    { id: 'x1-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x1-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 2093, level: 1 },
    { id: 'x1-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x1-e', type: 'env', name: 'shimmer', peak: 0.45, attack: 0.05, decay: 0.7, sustain: 0, attackCurve: 'lin', floor: 0.0054 },
    { id: 'x1-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x2-r', type: 'noise', name: 'trembling', freq: 23, steps: 1, loopLen: 1.3, rate: 1, level: 0.95 },
    { id: 'x2-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x2-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 3136, level: 1 },
    { id: 'x2-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x2-e', type: 'env', name: 'shimmer', peak: 0.36, attack: 0.05, decay: 0.7, sustain: 0, attackCurve: 'lin', floor: 0.0043, delay: 0.03 },
    { id: 'x2-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 6500, Q: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.09 },
  ], cables: [
    { from: 'n', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e1', to: 'br-g', port: 'gain' }, { from: 'br-e2', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'n', to: 'se-f' }, { from: 'se-f', to: 'se-g' }, { from: 'se-e', to: 'se-g', port: 'gain' }, { from: 'se-g', to: 'sum' },
    { from: 'lo-o', to: 'lo-g' }, { from: 'lo-e', to: 'lo-g', port: 'gain' }, { from: 'lo-b', to: 'lo-o', port: 'freq' }, { from: 'lo-g', to: 'sum' },
    { from: 'g-o', to: 'g-g' }, { from: 'g-e', to: 'g-g', port: 'gain' }, { from: 'g-g', to: 'sum' },
    { from: 'sh', to: 'sum' },
    { from: 'x1-r', to: 'x1-l' },
    { from: 'x1-o', to: 'x1-g' }, { from: 'x1-e', to: 'x1-g', port: 'gain' }, { from: 'x1-g', to: 'x1-t' }, { from: 'x1-l', to: 'x1-t', port: 'gain' }, { from: 'x1-t', to: 'sh' },
    { from: 'x2-r', to: 'x2-l' },
    { from: 'x2-o', to: 'x2-g' }, { from: 'x2-e', to: 'x2-g', port: 'gain' }, { from: 'x2-g', to: 'x2-t' }, { from: 'x2-l', to: 'x2-t', port: 'gain' }, { from: 'x2-t', to: 'sh' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  'DINO — POST MARKED': { group: 'LIGHT', project: 'dino', name: 'A point of light set down on the ground', kind: 'perc', dur: 0.35, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'br-f', type: 'filter', name: 'a breath, set down', ftype: 'bandpass', freq: 3300, Q: 1, freqEnd: 1300, glide: 0.1 },
    { id: 'br-g', type: 'gain', name: 'a breath, set down', gain: 0 },
    { id: 'br-e', type: 'env', name: 'a breath, set down', peak: 1.1, attack: 0.012, decay: 0.2, sustain: 0, attackCurve: 'lin', floor: 0.033 },
    { id: 'lo-o', type: 'osc', name: 'a soft point', wave: 'sine', freq: 820, freqMod: 1, level: 1 },
    { id: 'lo-g', type: 'gain', name: 'a soft point', gain: 0 },
    { id: 'lo-e', type: 'env', name: 'a soft point', peak: 0.11, attack: 0.014, decay: 0.24, sustain: 0, attackCurve: 'lin', floor: 0.0013 },
    { id: 'lo-b', type: 'env', name: 'a soft point bends', peak: -36, attack: 0.05, decay: 0.204, sustain: 0, attackCurve: 'lin' },
    { id: 'sh', type: 'gain', name: 'shimmer', gain: 0.3 },
    { id: 'x1-r', type: 'noise', name: 'trembling', freq: 19, steps: 1, loopLen: 1, rate: 1, level: 0.95 },
    { id: 'x1-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x1-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 3136, level: 1 },
    { id: 'x1-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x1-e', type: 'env', name: 'shimmer', peak: 0.5, attack: 0.02, decay: 0.24, sustain: 0, attackCurve: 'lin', floor: 0.006 },
    { id: 'x1-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x2-r', type: 'noise', name: 'trembling', freq: 23, steps: 1, loopLen: 1.3, rate: 1, level: 0.95 },
    { id: 'x2-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x2-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 4699, level: 1 },
    { id: 'x2-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x2-e', type: 'env', name: 'shimmer', peak: 0.4, attack: 0.02, decay: 0.24, sustain: 0, attackCurve: 'lin', floor: 0.0048, delay: 0.03 },
    { id: 'x2-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>br-f', type: 'math', name: 'tone moves it', mul: 420 },
    { id: 't>lo-o', type: 'math', name: 'tone moves it', mul: 24 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>br-f', type: 'math', name: 'the throw moves it', mul: 450 },
    { id: 'd1>sh', type: 'math', name: 'the throw moves it', mul: 0.12 },
    { id: 'd1>n', type: 'math', name: 'the throw moves it', mul: 0.15 },
    { id: 'd2', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 1.1, rate: 1, level: 1 },
    { id: 'd2>lo-o', type: 'math', name: 'the throw moves it', mul: 20 },
    { id: 'd2>sum', type: 'math', name: 'the throw moves it', mul: 0.12 },
    { id: 'd2>n2', type: 'math', name: 'the throw moves it', mul: 0.15 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7500, Q: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.1 },
  ], cables: [
    { from: 'n', to: 'br-f' }, { from: 'n2', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'lo-o', to: 'lo-g' }, { from: 'lo-e', to: 'lo-g', port: 'gain' }, { from: 'lo-b', to: 'lo-o', port: 'freq' }, { from: 'lo-g', to: 'sum' },
    { from: 'sh', to: 'sum' },
    { from: 'x1-r', to: 'x1-l' },
    { from: 'x1-o', to: 'x1-g' }, { from: 'x1-e', to: 'x1-g', port: 'gain' }, { from: 'x1-g', to: 'x1-t' }, { from: 'x1-l', to: 'x1-t', port: 'gain' }, { from: 'x1-t', to: 'sh' },
    { from: 'x2-r', to: 'x2-l' },
    { from: 'x2-o', to: 'x2-g' }, { from: 'x2-e', to: 'x2-g', port: 'gain' }, { from: 'x2-g', to: 'x2-t' }, { from: 'x2-l', to: 'x2-t', port: 'gain' }, { from: 'x2-t', to: 'sh' },
    { from: 'tone', to: 't>br-f' }, { from: 't>br-f', to: 'br-f', port: 'freq' }, { from: 'tone', to: 't>lo-o' }, { from: 't>lo-o', to: 'lo-o', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' },
    { from: 'd1', to: 'd1>br-f' }, { from: 'd1>br-f', to: 'br-f', port: 'freq' }, { from: 'd1', to: 'd1>sh' }, { from: 'd1>sh', to: 'sh', port: 'gain' }, { from: 'd1', to: 'd1>n' }, { from: 'd1>n', to: 'n', port: 'rate' },
    { from: 'd2', to: 'd2>lo-o' }, { from: 'd2>lo-o', to: 'lo-o', port: 'freq' }, { from: 'd2', to: 'd2>sum' }, { from: 'd2>sum', to: 'sum', port: 'gain' }, { from: 'd2', to: 'd2>n2' }, { from: 'd2>n2', to: 'n2', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  'DINO — RING CLOSES': { group: 'LIGHT', project: 'dino', name: 'The line becomes a ring, and has its gate', kind: 'perc', dur: 1.1, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'pt-f', type: 'filter', name: 'the last point', ftype: 'bandpass', freq: 3300, Q: 1, freqEnd: 1300, glide: 0.1 },
    { id: 'pt-g', type: 'gain', name: 'the last point', gain: 0 },
    { id: 'pt-e', type: 'env', name: 'the last point', peak: 0.9, attack: 0.012, decay: 0.18, sustain: 0, attackCurve: 'lin', floor: 0.027 },
    { id: 'br-f', type: 'filter', name: 'the light goes round', ftype: 'bandpass', freq: 800, Q: 0.9, freqEnd: 3000, glide: 0.34 },
    { id: 'br-g', type: 'gain', name: 'the light goes round', gain: 0 },
    { id: 'br-e', type: 'env', name: 'the light goes round', peak: 1.3, attack: 0.2, decay: 0.6, sustain: 0, attackCurve: 'lin', floor: 0.039, delay: 0.02 },
    { id: 'a-o', type: 'osc', name: 'G', wave: 'sine', freq: 392, level: 1 },
    { id: 'a-g', type: 'gain', name: 'G', gain: 0 },
    { id: 'a-e', type: 'env', name: 'G', peak: 0.17, attack: 0.05, decay: 0.45, sustain: 0, attackCurve: 'lin', floor: 0.002 },
    { id: 'b-o', type: 'osc', name: 'to C: whole', wave: 'sine', freq: 523.25, level: 1 },
    { id: 'b-g', type: 'gain', name: 'to C: whole', gain: 0 },
    { id: 'b-e', type: 'env', name: 'to C: whole', peak: 0.2, attack: 0.1, decay: 0.7, sustain: 0, attackCurve: 'lin', floor: 0.0024, delay: 0.12 },
    { id: 'c-o', type: 'osc', name: 'the C under it', wave: 'sine', freq: 261.63, level: 1 },
    { id: 'c-g', type: 'gain', name: 'the C under it', gain: 0 },
    { id: 'c-e', type: 'env', name: 'the C under it', peak: 0.14, attack: 0.12, decay: 0.7, sustain: 0, attackCurve: 'lin', floor: 0.0017, delay: 0.12 },
    { id: 'sh', type: 'gain', name: 'shimmer', gain: 0.36 },
    { id: 'x1-r', type: 'noise', name: 'trembling', freq: 19, steps: 1, loopLen: 1, rate: 1, level: 0.95 },
    { id: 'x1-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x1-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 2093, level: 1 },
    { id: 'x1-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x1-e', type: 'env', name: 'shimmer', peak: 0.6, attack: 0.14, decay: 0.62, sustain: 0, attackCurve: 'lin', floor: 0.0072, delay: 0.1 },
    { id: 'x1-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x2-r', type: 'noise', name: 'trembling', freq: 23, steps: 1, loopLen: 1.3, rate: 1, level: 0.95 },
    { id: 'x2-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x2-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 3136, level: 1 },
    { id: 'x2-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x2-e', type: 'env', name: 'shimmer', peak: 0.48, attack: 0.14, decay: 0.62, sustain: 0, attackCurve: 'lin', floor: 0.0058, delay: 0.13 },
    { id: 'x2-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x3-r', type: 'noise', name: 'trembling', freq: 31, steps: 1, loopLen: 0.7, rate: 1, level: 0.95 },
    { id: 'x3-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x3-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 4186, level: 1 },
    { id: 'x3-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x3-e', type: 'env', name: 'shimmer', peak: 0.33, attack: 0.14, decay: 0.62, sustain: 0, attackCurve: 'lin', floor: 0.004, delay: 0.16 },
    { id: 'x3-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7500, Q: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.115 },
  ], cables: [
    { from: 'n', to: 'pt-f' }, { from: 'pt-f', to: 'pt-g' }, { from: 'pt-e', to: 'pt-g', port: 'gain' }, { from: 'pt-g', to: 'sum' },
    { from: 'n', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'a-o', to: 'a-g' }, { from: 'a-e', to: 'a-g', port: 'gain' }, { from: 'a-g', to: 'sum' },
    { from: 'b-o', to: 'b-g' }, { from: 'b-e', to: 'b-g', port: 'gain' }, { from: 'b-g', to: 'sum' },
    { from: 'c-o', to: 'c-g' }, { from: 'c-e', to: 'c-g', port: 'gain' }, { from: 'c-g', to: 'sum' },
    { from: 'sh', to: 'sum' },
    { from: 'x1-r', to: 'x1-l' },
    { from: 'x1-o', to: 'x1-g' }, { from: 'x1-e', to: 'x1-g', port: 'gain' }, { from: 'x1-g', to: 'x1-t' }, { from: 'x1-l', to: 'x1-t', port: 'gain' }, { from: 'x1-t', to: 'sh' },
    { from: 'x2-r', to: 'x2-l' },
    { from: 'x2-o', to: 'x2-g' }, { from: 'x2-e', to: 'x2-g', port: 'gain' }, { from: 'x2-g', to: 'x2-t' }, { from: 'x2-l', to: 'x2-t', port: 'gain' }, { from: 'x2-t', to: 'sh' },
    { from: 'x3-r', to: 'x3-l' },
    { from: 'x3-o', to: 'x3-g' }, { from: 'x3-e', to: 'x3-g', port: 'gain' }, { from: 'x3-g', to: 'x3-t' }, { from: 'x3-l', to: 'x3-t', port: 'gain' }, { from: 'x3-t', to: 'sh' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },

  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — WHAT YOUR PARTNER SAYS (2026-12-27): the line bank the game's maker approved ("All fine") and the thirty lines after it, in both
  //  voices: recordings, each the take whose words read back right, made ready as the opening's talk was (rigs/slice-1/sound/make_voice.sh:
  //  silence off, -20 LUFS). As recorded: no `semi`. The five without words (grunt, ow, gasp, laugh, sigh) are here too. One patch a
  //  line of text, for there are many and they are all alike.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — MAN OKAY': { group: 'PEOPLE', project: 'dino', name: 'Man: "Okay."', kind: 'perc', dur: 0.54, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_okay.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN YES': { group: 'PEOPLE', project: 'dino', name: 'Man: "Yes."', kind: 'perc', dur: 0.55, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_yes.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN NO': { group: 'PEOPLE', project: 'dino', name: 'Man: "No."', kind: 'perc', dur: 0.54, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_no.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN NOT NOW': { group: 'PEOPLE', project: 'dino', name: 'Man: "Not now."', kind: 'perc', dur: 0.81, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_not_now.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN ON MY WAY': { group: 'PEOPLE', project: 'dino', name: 'Man: "On my way."', kind: 'perc', dur: 0.81, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_on_my_way.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN DONE': { group: 'PEOPLE', project: 'dino', name: 'Man: "Done."', kind: 'perc', dur: 0.5, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_done.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN THANKS': { group: 'PEOPLE', project: 'dino', name: 'Man: "Thanks."', kind: 'perc', dur: 0.54, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_thanks.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN SORRY': { group: 'PEOPLE', project: 'dino', name: 'Man: "Sorry."', kind: 'perc', dur: 0.62, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_sorry.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN GOOD IDEA': { group: 'PEOPLE', project: 'dino', name: 'Man: "Good idea."', kind: 'perc', dur: 0.74, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_good_idea.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN WHAT ARE YOU DOING': { group: 'PEOPLE', project: 'dino', name: 'Man: "What are you doing?"', kind: 'perc', dur: 0.77, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_what_are_you_doing.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LETS GO BACK': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s go back."', kind: 'perc', dur: 0.82, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_go_back.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN CAN YOU HELP ME': { group: 'PEOPLE', project: 'dino', name: 'Man: "Can you help me?"', kind: 'perc', dur: 0.72, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_can_you_help_me.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN NEED A HAND': { group: 'PEOPLE', project: 'dino', name: 'Man: "Need a hand?"', kind: 'perc', dur: 0.61, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_need_a_hand.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN COME WITH ME': { group: 'PEOPLE', project: 'dino', name: 'Man: "Come with me."', kind: 'perc', dur: 0.74, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_come_with_me.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN WAIT HERE': { group: 'PEOPLE', project: 'dino', name: 'Man: "Wait here."', kind: 'perc', dur: 0.61, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_wait_here.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN OVER HERE': { group: 'PEOPLE', project: 'dino', name: 'Man: "Over here!"', kind: 'perc', dur: 0.72, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_over_here.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN WHERE ARE YOU': { group: 'PEOPLE', project: 'dino', name: 'Man: "Where are you?"', kind: 'perc', dur: 0.89, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_where_are_you.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LETS GATHER WOOD': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s gather wood."', kind: 'perc', dur: 1.03, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_gather_wood.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LETS GATHER ORE': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s gather ore."', kind: 'perc', dur: 1.21, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_gather_ore.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LETS GATHER STONE': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s gather stone."', kind: 'perc', dur: 1.38, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_gather_stone.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LETS PICK BERRIES': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s pick berries."', kind: 'perc', dur: 1.33, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_pick_berries.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LETS GET WATER': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s get water."', kind: 'perc', dur: 0.84, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_get_water.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LETS GO FISHING': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s go fishing."', kind: 'perc', dur: 1.05, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_go_fishing.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LETS BUILD': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s build."', kind: 'perc', dur: 0.84, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_build.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LETS FEED THE DINOSAURS': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s feed the dinosaurs."', kind: 'perc', dur: 1.66, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_feed_the_dinosaurs.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN ILL KEEP WATCH': { group: 'PEOPLE', project: 'dino', name: 'Man: "I\'ll keep watch."', kind: 'perc', dur: 0.93, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_ill_keep_watch.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN MY PACK IS FULL': { group: 'PEOPLE', project: 'dino', name: 'Man: "My pack is full."', kind: 'perc', dur: 1.4, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_my_pack_is_full.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN WE NEED MORE WOOD': { group: 'PEOPLE', project: 'dino', name: 'Man: "We need more wood."', kind: 'perc', dur: 1.24, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_we_need_more_wood.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN WE NEED MORE STONE': { group: 'PEOPLE', project: 'dino', name: 'Man: "We need more stone."', kind: 'perc', dur: 1.55, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_we_need_more_stone.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN WE NEED MORE ORE': { group: 'PEOPLE', project: 'dino', name: 'Man: "We need more ore."', kind: 'perc', dur: 1.57, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_we_need_more_ore.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LOOK OUT': { group: 'PEOPLE', project: 'dino', name: 'Man: "Look out!"', kind: 'perc', dur: 0.5, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_look_out.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN HELP ME': { group: 'PEOPLE', project: 'dino', name: 'Man: "Help me!"', kind: 'perc', dur: 1.33, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_help_me.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN RUN': { group: 'PEOPLE', project: 'dino', name: 'Man: "Run!"', kind: 'perc', dur: 0.66, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_run.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN GET INSIDE': { group: 'PEOPLE', project: 'dino', name: 'Man: "Get inside!"', kind: 'perc', dur: 0.99, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_get_inside.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN BEHIND YOU': { group: 'PEOPLE', project: 'dino', name: 'Man: "Behind you!"', kind: 'perc', dur: 0.89, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_behind_you.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN STAY QUIET': { group: 'PEOPLE', project: 'dino', name: 'Man: "Stay quiet."', kind: 'perc', dur: 1.22, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_stay_quiet.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN ITS COMING BACK': { group: 'PEOPLE', project: 'dino', name: 'Man: "It\'s coming back."', kind: 'perc', dur: 1.25, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_its_coming_back.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN ITS GONE': { group: 'PEOPLE', project: 'dino', name: 'Man: "It\'s gone."', kind: 'perc', dur: 0.89, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_its_gone.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN THAT WAS CLOSE': { group: 'PEOPLE', project: 'dino', name: 'Man: "That was close."', kind: 'perc', dur: 0.99, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_that_was_close.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN IM HURT': { group: 'PEOPLE', project: 'dino', name: 'Man: "I\'m hurt."', kind: 'perc', dur: 0.86, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_im_hurt.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN IM HUNGRY': { group: 'PEOPLE', project: 'dino', name: 'Man: "I\'m hungry."', kind: 'perc', dur: 0.76, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_im_hungry.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN IM THIRSTY': { group: 'PEOPLE', project: 'dino', name: 'Man: "I\'m thirsty."', kind: 'perc', dur: 0.82, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_im_thirsty.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN IM TIRED': { group: 'PEOPLE', project: 'dino', name: 'Man: "I\'m tired."', kind: 'perc', dur: 1.27, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_im_tired.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN IM OKAY': { group: 'PEOPLE', project: 'dino', name: 'Man: "I\'m okay."', kind: 'perc', dur: 0.76, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_im_okay.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN THATS BETTER': { group: 'PEOPLE', project: 'dino', name: 'Man: "That\'s better."', kind: 'perc', dur: 0.86, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_thats_better.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN DID YOU HEAR THAT': { group: 'PEOPLE', project: 'dino', name: 'Man: "Did you hear that?"', kind: 'perc', dur: 0.84, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_did_you_hear_that.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN ITS GETTING DARK': { group: 'PEOPLE', project: 'dino', name: 'Man: "It\'s getting dark."', kind: 'perc', dur: 0.95, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_its_getting_dark.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN A STORM IS COMING': { group: 'PEOPLE', project: 'dino', name: 'Man: "A storm is coming."', kind: 'perc', dur: 1.57, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_a_storm_is_coming.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN I THINK ITS FRIENDLY': { group: 'PEOPLE', project: 'dino', name: 'Man: "I think it\'s friendly."', kind: 'perc', dur: 1.07, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_i_think_its_friendly.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN THATS A BIG ONE': { group: 'PEOPLE', project: 'dino', name: 'Man: "That\'s a big one."', kind: 'perc', dur: 1.37, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_thats_a_big_one.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN THATS IT': { group: 'PEOPLE', project: 'dino', name: 'Man: "That\'s it!"', kind: 'perc', dur: 0.51, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_thats_it.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN NICE WORK': { group: 'PEOPLE', project: 'dino', name: 'Man: "Nice work."', kind: 'perc', dur: 1.07, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_nice_work.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN NOT QUITE TRY AGAIN': { group: 'PEOPLE', project: 'dino', name: 'Man: "Not quite. Try again."', kind: 'perc', dur: 2.01, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_not_quite_try_again.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LETS WORK IT OUT': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s work it out."', kind: 'perc', dur: 1.07, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_work_it_out.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN GRUNT': { group: 'PEOPLE', project: 'dino', name: 'Man: grunt', kind: 'perc', dur: 1.06, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_grunt.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN OW': { group: 'PEOPLE', project: 'dino', name: 'Man: ow', kind: 'perc', dur: 0.64, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_ow.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN GASP': { group: 'PEOPLE', project: 'dino', name: 'Man: gasp', kind: 'perc', dur: 1.03, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_gasp.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LAUGH': { group: 'PEOPLE', project: 'dino', name: 'Man: laugh', kind: 'perc', dur: 1.35, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_laugh.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN SIGH': { group: 'PEOPLE', project: 'dino', name: 'Man: sigh', kind: 'perc', dur: 1.19, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_sigh.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN OKAY': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Okay."', kind: 'perc', dur: 0.6, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_okay.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN YES': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Yes."', kind: 'perc', dur: 0.64, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_yes.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN NO': { group: 'PEOPLE', project: 'dino', name: 'Woman: "No."', kind: 'perc', dur: 0.56, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_no.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN NOT NOW': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Not now."', kind: 'perc', dur: 0.91, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_not_now.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN ON MY WAY': { group: 'PEOPLE', project: 'dino', name: 'Woman: "On my way."', kind: 'perc', dur: 0.73, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_on_my_way.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN DONE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Done."', kind: 'perc', dur: 0.58, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_done.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN THANKS': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Thanks."', kind: 'perc', dur: 0.51, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_thanks.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN SORRY': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Sorry."', kind: 'perc', dur: 0.61, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_sorry.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN GOOD IDEA': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Good idea."', kind: 'perc', dur: 0.92, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_good_idea.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN WHAT ARE YOU DOING': { group: 'PEOPLE', project: 'dino', name: 'Woman: "What are you doing?"', kind: 'perc', dur: 0.71, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_what_are_you_doing.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LETS GO BACK': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s go back."', kind: 'perc', dur: 0.94, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_go_back.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN CAN YOU HELP ME': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Can you help me?"', kind: 'perc', dur: 0.72, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_can_you_help_me.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN NEED A HAND': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Need a hand?"', kind: 'perc', dur: 0.69, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_need_a_hand.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN COME WITH ME': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Come with me."', kind: 'perc', dur: 1, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_come_with_me.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN WAIT HERE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Wait here."', kind: 'perc', dur: 0.68, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_wait_here.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN OVER HERE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Over here!"', kind: 'perc', dur: 0.8, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_over_here.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN WHERE ARE YOU': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Where are you?"', kind: 'perc', dur: 0.79, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_where_are_you.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LETS GATHER WOOD': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s gather wood."', kind: 'perc', dur: 1.24, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_gather_wood.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LETS GATHER ORE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s gather ore."', kind: 'perc', dur: 1.08, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_gather_ore.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LETS GATHER STONE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s gather stone."', kind: 'perc', dur: 1.26, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_gather_stone.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LETS PICK BERRIES': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s pick berries."', kind: 'perc', dur: 1.19, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_pick_berries.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LETS GET WATER': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s get water."', kind: 'perc', dur: 0.88, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_get_water.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LETS GO FISHING': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s go fishing."', kind: 'perc', dur: 1.15, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_go_fishing.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LETS BUILD': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s build."', kind: 'perc', dur: 0.81, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_build.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LETS FEED THE DINOSAURS': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s feed the dinosaurs."', kind: 'perc', dur: 1.57, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_feed_the_dinosaurs.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN ILL KEEP WATCH': { group: 'PEOPLE', project: 'dino', name: 'Woman: "I\'ll keep watch."', kind: 'perc', dur: 0.93, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_ill_keep_watch.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN MY PACK IS FULL': { group: 'PEOPLE', project: 'dino', name: 'Woman: "My pack is full."', kind: 'perc', dur: 1.37, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_my_pack_is_full.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN WE NEED MORE WOOD': { group: 'PEOPLE', project: 'dino', name: 'Woman: "We need more wood."', kind: 'perc', dur: 1.13, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_we_need_more_wood.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN WE NEED MORE STONE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "We need more stone."', kind: 'perc', dur: 1.17, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_we_need_more_stone.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN WE NEED MORE ORE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "We need more ore."', kind: 'perc', dur: 1.25, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_we_need_more_ore.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LOOK OUT': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Look out!"', kind: 'perc', dur: 0.77, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_look_out.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN HELP ME': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Help me!"', kind: 'perc', dur: 0.95, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_help_me.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN RUN': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Run!"', kind: 'perc', dur: 0.85, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_run.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN GET INSIDE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Get inside!"', kind: 'perc', dur: 1.11, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_get_inside.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN BEHIND YOU': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Behind you!"', kind: 'perc', dur: 0.73, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_behind_you.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN STAY QUIET': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Stay quiet."', kind: 'perc', dur: 1.32, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_stay_quiet.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN ITS COMING BACK': { group: 'PEOPLE', project: 'dino', name: 'Woman: "It\'s coming back."', kind: 'perc', dur: 1.42, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_its_coming_back.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN ITS GONE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "It\'s gone."', kind: 'perc', dur: 0.83, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_its_gone.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN THAT WAS CLOSE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "That was close."', kind: 'perc', dur: 1.2, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_that_was_close.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN IM HURT': { group: 'PEOPLE', project: 'dino', name: 'Woman: "I\'m hurt."', kind: 'perc', dur: 0.95, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_im_hurt.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN IM HUNGRY': { group: 'PEOPLE', project: 'dino', name: 'Woman: "I\'m hungry."', kind: 'perc', dur: 0.73, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_im_hungry.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN IM THIRSTY': { group: 'PEOPLE', project: 'dino', name: 'Woman: "I\'m thirsty."', kind: 'perc', dur: 0.8, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_im_thirsty.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN IM TIRED': { group: 'PEOPLE', project: 'dino', name: 'Woman: "I\'m tired."', kind: 'perc', dur: 1.17, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_im_tired.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN IM OKAY': { group: 'PEOPLE', project: 'dino', name: 'Woman: "I\'m okay."', kind: 'perc', dur: 0.69, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_im_okay.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN THATS BETTER': { group: 'PEOPLE', project: 'dino', name: 'Woman: "That\'s better."', kind: 'perc', dur: 1.1, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_thats_better.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN DID YOU HEAR THAT': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Did you hear that?"', kind: 'perc', dur: 0.95, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_did_you_hear_that.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN ITS GETTING DARK': { group: 'PEOPLE', project: 'dino', name: 'Woman: "It\'s getting dark."', kind: 'perc', dur: 1.03, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_its_getting_dark.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN A STORM IS COMING': { group: 'PEOPLE', project: 'dino', name: 'Woman: "A storm is coming."', kind: 'perc', dur: 1.31, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_a_storm_is_coming.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN I THINK ITS FRIENDLY': { group: 'PEOPLE', project: 'dino', name: 'Woman: "I think it\'s friendly."', kind: 'perc', dur: 1, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_i_think_its_friendly.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN THATS A BIG ONE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "That\'s a big one."', kind: 'perc', dur: 1.42, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_thats_a_big_one.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN THATS IT': { group: 'PEOPLE', project: 'dino', name: 'Woman: "That\'s it!"', kind: 'perc', dur: 0.77, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_thats_it.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN NICE WORK': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Nice work."', kind: 'perc', dur: 0.81, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_nice_work.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN NOT QUITE TRY AGAIN': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Not quite. Try again."', kind: 'perc', dur: 2.17, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_not_quite_try_again.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LETS WORK IT OUT': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s work it out."', kind: 'perc', dur: 1.09, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_work_it_out.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN GRUNT': { group: 'PEOPLE', project: 'dino', name: 'Woman: grunt', kind: 'perc', dur: 0.85, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_grunt.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN OW': { group: 'PEOPLE', project: 'dino', name: 'Woman: ow', kind: 'perc', dur: 1.02, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_ow.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN GASP': { group: 'PEOPLE', project: 'dino', name: 'Woman: gasp', kind: 'perc', dur: 0.97, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_gasp.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LAUGH': { group: 'PEOPLE', project: 'dino', name: 'Woman: laugh', kind: 'perc', dur: 1.17, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_laugh.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN SIGH': { group: 'PEOPLE', project: 'dino', name: 'Woman: sigh', kind: 'perc', dur: 0.87, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_sigh.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN WE NEED TOOLS': { group: 'PEOPLE', project: 'dino', name: 'Man: "We need tools."', kind: 'perc', dur: 1.18, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_we_need_tools.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LOOK FOR STONES': { group: 'PEOPLE', project: 'dino', name: 'Man: "Look for stones."', kind: 'perc', dur: 1.12, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_look_for_stones.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LETS MAKE AN AXE': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s make an axe."', kind: 'perc', dur: 1.09, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_make_an_axe.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN THAT TREE IS TOO THICK': { group: 'PEOPLE', project: 'dino', name: 'Man: "That tree is too thick."', kind: 'perc', dur: 1.46, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_that_tree_is_too_thick.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN WE NEED A BETTER AXE': { group: 'PEOPLE', project: 'dino', name: 'Man: "We need a better axe."', kind: 'perc', dur: 1.54, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_we_need_a_better_axe.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN WE SHOULD FIND WATER': { group: 'PEOPLE', project: 'dino', name: 'Man: "We should find water."', kind: 'perc', dur: 1.13, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_we_should_find_water.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN WE SHOULD FIND FOOD': { group: 'PEOPLE', project: 'dino', name: 'Man: "We should find food."', kind: 'perc', dur: 1.01, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_we_should_find_food.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LETS EAT': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s eat."', kind: 'perc', dur: 0.77, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_eat.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LETS BUILD A FENCE': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s build a fence."', kind: 'perc', dur: 1.25, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_build_a_fence.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN THE FENCE IS DONE': { group: 'PEOPLE', project: 'dino', name: 'Man: "The fence is done."', kind: 'perc', dur: 1.57, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_the_fence_is_done.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LETS MAKE IT': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s make it."', kind: 'perc', dur: 0.79, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_make_it.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN WE HAVE WHAT WE NEED': { group: 'PEOPLE', project: 'dino', name: 'Man: "We have what we need."', kind: 'perc', dur: 1.2, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_we_have_what_we_need.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN WE DONT HAVE ENOUGH': { group: 'PEOPLE', project: 'dino', name: 'Man: "We don\'t have enough."', kind: 'perc', dur: 1.23, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_we_dont_have_enough.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN ILL PUT IT AWAY': { group: 'PEOPLE', project: 'dino', name: 'Man: "I\'ll put it away."', kind: 'perc', dur: 0.92, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_ill_put_it_away.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN EASY NOW': { group: 'PEOPLE', project: 'dino', name: 'Man: "Easy now."', kind: 'perc', dur: 1.09, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_easy_now.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN ITS WATCHING US': { group: 'PEOPLE', project: 'dino', name: 'Man: "It\'s watching us."', kind: 'perc', dur: 1.42, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_its_watching_us.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN IT TRUSTS US': { group: 'PEOPLE', project: 'dino', name: 'Man: "It trusts us."', kind: 'perc', dur: 1.51, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_it_trusts_us.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN ITS HATCHING': { group: 'PEOPLE', project: 'dino', name: 'Man: "It\'s hatching!"', kind: 'perc', dur: 0.89, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_its_hatching.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN ITS HUNGRY': { group: 'PEOPLE', project: 'dino', name: 'Man: "It\'s hungry."', kind: 'perc', dur: 0.86, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_its_hungry.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN LETS LIGHT A FIRE': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s light a fire."', kind: 'perc', dur: 1.08, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_light_a_fire.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN STAY CLOSE': { group: 'PEOPLE', project: 'dino', name: 'Man: "Stay close."', kind: 'perc', dur: 1.14, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_stay_close.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN ITS MORNING': { group: 'PEOPLE', project: 'dino', name: 'Man: "It\'s morning."', kind: 'perc', dur: 0.98, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_its_morning.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN THE POWER IS BACK': { group: 'PEOPLE', project: 'dino', name: 'Man: "The power is back!"', kind: 'perc', dur: 1.66, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_the_power_is_back.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN WE NEED MORE POWER': { group: 'PEOPLE', project: 'dino', name: 'Man: "We need more power."', kind: 'perc', dur: 1.37, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_we_need_more_power.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN WHAT SHOULD WE DO': { group: 'PEOPLE', project: 'dino', name: 'Man: "What should we do?"', kind: 'perc', dur: 1.05, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_what_should_we_do.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN FOLLOW ME': { group: 'PEOPLE', project: 'dino', name: 'Man: "Follow me."', kind: 'perc', dur: 0.59, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_follow_me.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN YOU LEAD': { group: 'PEOPLE', project: 'dino', name: 'Man: "You lead."', kind: 'perc', dur: 0.7, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_you_lead.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN CHECK THE MAP': { group: 'PEOPLE', project: 'dino', name: 'Man: "Check the map."', kind: 'perc', dur: 0.84, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_check_the_map.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN THE REST OF THE LAB IS GONE': { group: 'PEOPLE', project: 'dino', name: 'Man: "The rest of the lab is gone."', kind: 'perc', dur: 1.97, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_the_rest_of_the_lab_is_gone.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — MAN WERE ON OUR OWN': { group: 'PEOPLE', project: 'dino', name: 'Man: "We\'re on our own."', kind: 'perc', dur: 1.09, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/man_were_on_our_own.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN WE NEED TOOLS': { group: 'PEOPLE', project: 'dino', name: 'Woman: "We need tools."', kind: 'perc', dur: 1.23, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_we_need_tools.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LOOK FOR STONES': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Look for stones."', kind: 'perc', dur: 1.17, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_look_for_stones.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LETS MAKE AN AXE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s make an axe."', kind: 'perc', dur: 1.11, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_make_an_axe.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN THAT TREE IS TOO THICK': { group: 'PEOPLE', project: 'dino', name: 'Woman: "That tree is too thick."', kind: 'perc', dur: 1.43, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_that_tree_is_too_thick.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN WE NEED A BETTER AXE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "We need a better axe."', kind: 'perc', dur: 1.47, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_we_need_a_better_axe.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN WE SHOULD FIND WATER': { group: 'PEOPLE', project: 'dino', name: 'Woman: "We should find water."', kind: 'perc', dur: 1.11, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_we_should_find_water.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN WE SHOULD FIND FOOD': { group: 'PEOPLE', project: 'dino', name: 'Woman: "We should find food."', kind: 'perc', dur: 1.07, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_we_should_find_food.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LETS EAT': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s eat."', kind: 'perc', dur: 0.72, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_eat.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LETS BUILD A FENCE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s build a fence."', kind: 'perc', dur: 1.33, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_build_a_fence.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN THE FENCE IS DONE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "The fence is done."', kind: 'perc', dur: 1.7, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_the_fence_is_done.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LETS MAKE IT': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s make it."', kind: 'perc', dur: 0.74, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_make_it.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN WE HAVE WHAT WE NEED': { group: 'PEOPLE', project: 'dino', name: 'Woman: "We have what we need."', kind: 'perc', dur: 1.28, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_we_have_what_we_need.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN WE DONT HAVE ENOUGH': { group: 'PEOPLE', project: 'dino', name: 'Woman: "We don\'t have enough."', kind: 'perc', dur: 1.23, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_we_dont_have_enough.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN ILL PUT IT AWAY': { group: 'PEOPLE', project: 'dino', name: 'Woman: "I\'ll put it away."', kind: 'perc', dur: 0.9, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_ill_put_it_away.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN EASY NOW': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Easy now."', kind: 'perc', dur: 1.16, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_easy_now.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN ITS WATCHING US': { group: 'PEOPLE', project: 'dino', name: 'Woman: "It\'s watching us."', kind: 'perc', dur: 1.48, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_its_watching_us.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN IT TRUSTS US': { group: 'PEOPLE', project: 'dino', name: 'Woman: "It trusts us."', kind: 'perc', dur: 1.5, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_it_trusts_us.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN ITS HATCHING': { group: 'PEOPLE', project: 'dino', name: 'Woman: "It\'s hatching!"', kind: 'perc', dur: 0.97, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_its_hatching.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN ITS HUNGRY': { group: 'PEOPLE', project: 'dino', name: 'Woman: "It\'s hungry."', kind: 'perc', dur: 0.81, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_its_hungry.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN LETS LIGHT A FIRE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s light a fire."', kind: 'perc', dur: 1.12, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_light_a_fire.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN STAY CLOSE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Stay close."', kind: 'perc', dur: 1.07, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_stay_close.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN ITS MORNING': { group: 'PEOPLE', project: 'dino', name: 'Woman: "It\'s morning."', kind: 'perc', dur: 1.03, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_its_morning.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN THE POWER IS BACK': { group: 'PEOPLE', project: 'dino', name: 'Woman: "The power is back!"', kind: 'perc', dur: 1.66, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_the_power_is_back.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN WE NEED MORE POWER': { group: 'PEOPLE', project: 'dino', name: 'Woman: "We need more power."', kind: 'perc', dur: 1.41, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_we_need_more_power.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN WHAT SHOULD WE DO': { group: 'PEOPLE', project: 'dino', name: 'Woman: "What should we do?"', kind: 'perc', dur: 1.07, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_what_should_we_do.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN FOLLOW ME': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Follow me."', kind: 'perc', dur: 0.6, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_follow_me.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN YOU LEAD': { group: 'PEOPLE', project: 'dino', name: 'Woman: "You lead."', kind: 'perc', dur: 0.71, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_you_lead.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN CHECK THE MAP': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Check the map."', kind: 'perc', dur: 0.82, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_check_the_map.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN THE REST OF THE LAB IS GONE': { group: 'PEOPLE', project: 'dino', name: 'Woman: "The rest of the lab is gone."', kind: 'perc', dur: 2.01, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_the_rest_of_the_lab_is_gone.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  'DINO — WOMAN WERE ON OUR OWN': { group: 'PEOPLE', project: 'dino', name: 'Woman: "We\'re on our own."', kind: 'perc', dur: 1.09, nodes: [{ id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_were_on_our_own.mp3', speed: 1, level: 1, start: 0, delay: 0 }, { id: 'air', type: 'send', name: 'air', gain: 0.03 }, { id: 'out', type: 'out', name: 'output', gain: 0.9 }], cables: [{ from: 'call', to: 'out' }, { from: 'call', to: 'air' }] },
  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — MAKING BY HAND (2026-12-27): a thing picked up, a part laid down, a stone head set, a vine wound, the thing made. As the rounds before: what
  //  is touched or knocked is noise and nothing else, a short broad burst over a dull knock and a thump, and starts at its first sample. KNOB: tone, -0.6 .. 0.6,
  //  thrown afresh every play by the game; beside it a die or two of the patch's own.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — PICKED UP': { group: 'MAKING', project: 'dino', name: 'A stone or a stick picked up off the ground', kind: 'perc', dur: 0.45, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'ga', type: 'noise', name: 'blades of grass', freq: 83, steps: 1, loopLen: 1, rate: 1, level: 0.5 },
    { id: 'ru-f', type: 'filter', name: 'the grass lets go of it', ftype: 'bandpass', freq: 2400, Q: 0.5 },
    { id: 'ru-g', type: 'gain', name: 'the grass lets go of it', gain: 0 },
    { id: 'ru-e', type: 'env', name: 'the grass lets go of it', peak: 0.42, attack: 0.006, decay: 0.24, sustain: 0, floor: 0.0042 },
    { id: 'ru-a', type: 'gain', name: 'the grass lets go of it', gain: 0.6 },
    { id: 'sc-f', type: 'filter', name: 'earth under it', ftype: 'bandpass', freq: 640, Q: 0.7 },
    { id: 'sc-g', type: 'gain', name: 'earth under it', gain: 0 },
    { id: 'sc-e1', type: 'env', name: 'earth under it', peak: 0.8, attack: 0.002, decay: 0.07, sustain: 0 },
    { id: 'sc-e2', type: 'env', name: 'earth under it', peak: 0.35, attack: 0.004, decay: 0.05, sustain: 0, delay: 0.065 },
    { id: 'pa-f', type: 'filter', name: 'into the palm', ftype: 'bandpass', freq: 880, Q: 0.8 },
    { id: 'pa-g', type: 'gain', name: 'into the palm', gain: 0 },
    { id: 'pa-e', type: 'env', name: 'into the palm', peak: 0.75, attack: 0.002, decay: 0.05, sustain: 0, delay: 0.15 },
    { id: 'wo-f', type: 'filter', name: 'the weight of it', ftype: 'lowpass', freq: 290, Q: 0.8 },
    { id: 'wo-g', type: 'gain', name: 'the weight of it', gain: 0 },
    { id: 'wo-e1', type: 'env', name: 'the weight of it', peak: 0.5, attack: 0, decay: 0.06, sustain: 0 },
    { id: 'wo-e2', type: 'env', name: 'the weight of it', peak: 1, attack: 0.002, decay: 0.09, sustain: 0, delay: 0.15 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>ru-f', type: 'math', name: 'tone moves it', mul: 420 },
    { id: 't>pa-f', type: 'math', name: 'tone moves it', mul: 170 },
    { id: 't>sc-f', type: 'math', name: 'tone moves it', mul: -120 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>sc-f', type: 'math', name: 'the throw moves it', mul: 90 },
    { id: 'd1>n', type: 'math', name: 'the throw moves it', mul: 0.15 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 5200, Q: 0.3 },
    { id: 'air', type: 'send', name: 'air', gain: 0.05 },
    { id: 'out', type: 'out', name: 'output', gain: 0.56 },
  ], cables: [
    { from: 'n', to: 'ru-f' }, { from: 'ru-f', to: 'ru-g' }, { from: 'ru-e', to: 'ru-g', port: 'gain' }, { from: 'ru-g', to: 'ru-a' }, { from: 'ga', to: 'ru-a', port: 'gain' }, { from: 'ru-a', to: 'sum' },
    { from: 'n2', to: 'sc-f' }, { from: 'sc-f', to: 'sc-g' }, { from: 'sc-e1', to: 'sc-g', port: 'gain' }, { from: 'sc-e2', to: 'sc-g', port: 'gain' }, { from: 'sc-g', to: 'sum' },
    { from: 'n2', to: 'pa-f' }, { from: 'pa-f', to: 'pa-g' }, { from: 'pa-e', to: 'pa-g', port: 'gain' }, { from: 'pa-g', to: 'sum' },
    { from: 'n3', to: 'wo-f' }, { from: 'wo-f', to: 'wo-g' }, { from: 'wo-e1', to: 'wo-g', port: 'gain' }, { from: 'wo-e2', to: 'wo-g', port: 'gain' }, { from: 'wo-g', to: 'sum' },
    { from: 'tone', to: 't>ru-f' }, { from: 't>ru-f', to: 'ru-f', port: 'freq' }, { from: 'tone', to: 't>pa-f' }, { from: 't>pa-f', to: 'pa-f', port: 'freq' }, { from: 'tone', to: 't>sc-f' }, { from: 't>sc-f', to: 'sc-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>sc-f' }, { from: 'd1>sc-f', to: 'sc-f', port: 'freq' }, { from: 'd1', to: 'd1>n' }, { from: 'd1>n', to: 'n', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — PART LAID DOWN': { group: 'MAKING', project: 'dino', name: 'A part laid down on the ground', kind: 'perc', dur: 0.4, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'kn-f', type: 'filter', name: 'it touches', ftype: 'bandpass', freq: 470, Q: 0.9 },
    { id: 'kn-g', type: 'gain', name: 'it touches', gain: 0 },
    { id: 'kn-e', type: 'env', name: 'it touches', peak: 1.6, attack: 0, decay: 0.1, sustain: 0 },
    { id: 'cl-f', type: 'filter', name: 'one end, then the other', ftype: 'bandpass', freq: 1350, Q: 0.6 },
    { id: 'cl-g', type: 'gain', name: 'one end, then the other', gain: 0 },
    { id: 'cl-e1', type: 'env', name: 'one end, then the other', peak: 0.6, attack: 0, decay: 0.03, sustain: 0 },
    { id: 'cl-e2', type: 'env', name: 'one end, then the other', peak: 0.32, attack: 0, decay: 0.026, sustain: 0, delay: 0.05 },
    { id: 'cl-d', type: 'delay', name: 'one end, then the other, how late', time: 0.004, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'th-f', type: 'filter', name: 'the ground', ftype: 'lowpass', freq: 175, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'the ground', gain: 0 },
    { id: 'th-e', type: 'env', name: 'the ground', peak: 1.7, attack: 0, decay: 0.16, sustain: 0 },
    { id: 'ga', type: 'noise', name: 'grit', freq: 109, steps: 1, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'gr-f', type: 'filter', name: 'grit pressed', ftype: 'bandpass', freq: 2500, Q: 0.5 },
    { id: 'gr-g', type: 'gain', name: 'grit pressed', gain: 0 },
    { id: 'gr-e', type: 'env', name: 'grit pressed', peak: 0.42, attack: 0.006, decay: 0.2, sustain: 0, floor: 0.0025, delay: 0.004 },
    { id: 'gr-a', type: 'gain', name: 'grit pressed', gain: 0.3 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>kn-f', type: 'math', name: 'tone moves it', mul: 110 },
    { id: 't>cl-f', type: 'math', name: 'tone moves it', mul: 330 },
    { id: 't>cl-d', type: 'math', name: 'tone moves it', mul: 0.004 },
    { id: 't>gr-f', type: 'math', name: 'tone moves it', mul: 400 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>kn-f', type: 'math', name: 'the throw moves it', mul: 60 },
    { id: 'd1>n2', type: 'math', name: 'the throw moves it', mul: 0.15 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 5000, Q: 0.3 },
    { id: 'air', type: 'send', name: 'air', gain: 0.06 },
    { id: 'out', type: 'out', name: 'output', gain: 0.5 },
  ], cables: [
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'n', to: 'cl-f' }, { from: 'cl-f', to: 'cl-g' }, { from: 'cl-e1', to: 'cl-g', port: 'gain' }, { from: 'cl-e2', to: 'cl-g', port: 'gain' }, { from: 'cl-g', to: 'cl-d' }, { from: 'cl-d', to: 'sum' },
    { from: 'n3', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'sum' },
    { from: 'n', to: 'gr-f' }, { from: 'gr-f', to: 'gr-g' }, { from: 'gr-e', to: 'gr-g', port: 'gain' }, { from: 'gr-g', to: 'gr-a' }, { from: 'ga', to: 'gr-a', port: 'gain' }, { from: 'gr-a', to: 'sum' },
    { from: 'tone', to: 't>kn-f' }, { from: 't>kn-f', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't>cl-f' }, { from: 't>cl-f', to: 'cl-f', port: 'freq' }, { from: 'tone', to: 't>cl-d' }, { from: 't>cl-d', to: 'cl-d', port: 'time' }, { from: 'tone', to: 't>gr-f' }, { from: 't>gr-f', to: 'gr-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>kn-f' }, { from: 'd1>kn-f', to: 'kn-f', port: 'freq' }, { from: 'd1', to: 'd1>n2' }, { from: 'd1>n2', to: 'n2', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — STONE SET': { group: 'MAKING', project: 'dino', name: 'A stone head set into its wooden handle', kind: 'perc', dur: 0.5, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'cr-f', type: 'filter', name: 'stone on wood', ftype: 'bandpass', freq: 2200, Q: 0.55 },
    { id: 'cr-g', type: 'gain', name: 'stone on wood', gain: 0 },
    { id: 'cr-e1', type: 'env', name: 'stone on wood', peak: 1, attack: 0, decay: 0.03, sustain: 0 },
    { id: 'cr-e2', type: 'env', name: 'stone on wood', peak: 0.6, attack: 0, decay: 0.024, sustain: 0, delay: 0.1 },
    { id: 'kn-f', type: 'filter', name: 'the knock', ftype: 'bandpass', freq: 640, Q: 0.9 },
    { id: 'kn-g', type: 'gain', name: 'the knock', gain: 0 },
    { id: 'kn-e1', type: 'env', name: 'the knock', peak: 1.9, attack: 0, decay: 0.09, sustain: 0 },
    { id: 'kn-e2', type: 'env', name: 'the knock', peak: 1.2, attack: 0, decay: 0.07, sustain: 0, delay: 0.1 },
    { id: 'wo-f', type: 'filter', name: 'the handle takes it', ftype: 'bandpass', freq: 320, Q: 0.8 },
    { id: 'wo-g', type: 'gain', name: 'the handle takes it', gain: 0 },
    { id: 'wo-e1', type: 'env', name: 'the handle takes it', peak: 1.4, attack: 0, decay: 0.13, sustain: 0 },
    { id: 'wo-e2', type: 'env', name: 'the handle takes it', peak: 0.9, attack: 0, decay: 0.1, sustain: 0, delay: 0.1 },
    { id: 'ro', type: 'noise', name: 'rough', freq: 67, steps: 1, loopLen: 1, rate: 1, level: 0.6 },
    { id: 'ri-f', type: 'filter', name: 'turned till it holds', ftype: 'bandpass', freq: 1700, Q: 0.7 },
    { id: 'ri-g', type: 'gain', name: 'turned till it holds', gain: 0 },
    { id: 'ri-e', type: 'env', name: 'turned till it holds', peak: 0.34, attack: 0.03, decay: 0.2, sustain: 0, floor: 0.0068, delay: 0.15 },
    { id: 'ri-a', type: 'gain', name: 'turned till it holds', gain: 0.5 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>cr-f', type: 'math', name: 'tone moves it', mul: 420 },
    { id: 't>kn-f', type: 'math', name: 'tone moves it', mul: 120 },
    { id: 't>wo-f', type: 'math', name: 'tone moves it', mul: 50 },
    { id: 't>ri-f', type: 'math', name: 'tone moves it', mul: -260 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>kn-f', type: 'math', name: 'the throw moves it', mul: 70 },
    { id: 'd1>n2', type: 'math', name: 'the throw moves it', mul: 0.12 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7500, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.07 },
    { id: 'out', type: 'out', name: 'output', gain: 0.55 },
  ], cables: [
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e1', to: 'cr-g', port: 'gain' }, { from: 'cr-e2', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e1', to: 'kn-g', port: 'gain' }, { from: 'kn-e2', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'n3', to: 'wo-f' }, { from: 'wo-f', to: 'wo-g' }, { from: 'wo-e1', to: 'wo-g', port: 'gain' }, { from: 'wo-e2', to: 'wo-g', port: 'gain' }, { from: 'wo-g', to: 'sum' },
    { from: 'n', to: 'ri-f' }, { from: 'ri-f', to: 'ri-g' }, { from: 'ri-e', to: 'ri-g', port: 'gain' }, { from: 'ri-g', to: 'ri-a' }, { from: 'ro', to: 'ri-a', port: 'gain' }, { from: 'ri-a', to: 'sum' },
    { from: 'tone', to: 't>cr-f' }, { from: 't>cr-f', to: 'cr-f', port: 'freq' }, { from: 'tone', to: 't>kn-f' }, { from: 't>kn-f', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't>wo-f' }, { from: 't>wo-f', to: 'wo-f', port: 'freq' }, { from: 'tone', to: 't>ri-f' }, { from: 't>ri-f', to: 'ri-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>kn-f' }, { from: 'd1>kn-f', to: 'kn-f', port: 'freq' }, { from: 'd1', to: 'd1>n2' }, { from: 'd1>n2', to: 'n2', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — VINE WOUND': { group: 'MAKING', project: 'dino', name: 'A vine wound round and pulled tight', kind: 'perc', dur: 1.05, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'f1', type: 'noise', name: 'fibres', freq: 71, steps: 1, loopLen: 1, rate: 1, level: 1 },
    { id: 'f2', type: 'noise', name: 'fibres', freq: 43, steps: 1, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'ji', type: 'noise', name: 'never evenly', freq: 11, steps: 1, loopLen: 1, rate: 1, level: 0.25 },
    { id: 'fi-f', type: 'filter', name: 'fibres over wood', ftype: 'bandpass', freq: 1050, Q: 1.1 },
    { id: 'fi-g', type: 'gain', name: 'fibres over wood', gain: 0 },
    { id: 'fi-e1', type: 'env', name: 'fibres over wood', peak: 0.8, attack: 0.05, decay: 0.2, sustain: 0, floor: 0.016 },
    { id: 'fi-e2', type: 'env', name: 'fibres over wood', peak: 0.66, attack: 0.06, decay: 0.2, sustain: 0, floor: 0.013, delay: 0.27 },
    { id: 'fi-e3', type: 'env', name: 'fibres over wood', peak: 0.9, attack: 0.07, decay: 0.24, sustain: 0, floor: 0.018, delay: 0.54 },
    { id: 'hi-f', type: 'filter', name: 'it slides', ftype: 'bandpass', freq: 2500, Q: 0.5 },
    { id: 'hi-g', type: 'gain', name: 'it slides', gain: 0 },
    { id: 'hi-e1', type: 'env', name: 'it slides', peak: 0.336, attack: 0.05, decay: 0.2, sustain: 0, floor: 0.0067 },
    { id: 'hi-e2', type: 'env', name: 'it slides', peak: 0.2772, attack: 0.06, decay: 0.2, sustain: 0, floor: 0.0055, delay: 0.27 },
    { id: 'hi-e3', type: 'env', name: 'it slides', peak: 0.378, attack: 0.07, decay: 0.24, sustain: 0, floor: 0.0076, delay: 0.54 },
    { id: 'hi-a', type: 'gain', name: 'it slides', gain: 0.6 },
    { id: 'ti-f', type: 'filter', name: 'and is pulled tight', ftype: 'bandpass', freq: 430, Q: 1.8 },
    { id: 'ti-g', type: 'gain', name: 'and is pulled tight', gain: 0 },
    { id: 'ti-e', type: 'env', name: 'and is pulled tight', peak: 0.9, attack: 0.03, decay: 0.12, sustain: 0, floor: 0.045, delay: 0.78 },
    { id: 'kn-f', type: 'filter', name: 'the end tucked in', ftype: 'bandpass', freq: 620, Q: 0.8 },
    { id: 'kn-g', type: 'gain', name: 'the end tucked in', gain: 0 },
    { id: 'kn-e', type: 'env', name: 'the end tucked in', peak: 0.7, attack: 0.002, decay: 0.05, sustain: 0, delay: 0.9 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>fi-f', type: 'math', name: 'tone moves it', mul: 200 },
    { id: 't>f1', type: 'math', name: 'tone moves it', mul: 0.2 },
    { id: 't>f2', type: 'math', name: 'tone moves it', mul: -0.15 },
    { id: 't>hi-f', type: 'math', name: 'tone moves it', mul: 400 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 5200, Q: 0.3 },
    { id: 'air', type: 'send', name: 'air', gain: 0.04 },
    { id: 'out', type: 'out', name: 'output', gain: 0.44 },
  ], cables: [
    { from: 'ji', to: 'f1', port: 'rate' }, { from: 'ji', to: 'f2', port: 'rate' },
    { from: 'f1', to: 'fi-f' }, { from: 'f2', to: 'fi-f' }, { from: 'fi-f', to: 'fi-g' }, { from: 'fi-e1', to: 'fi-g', port: 'gain' }, { from: 'fi-e2', to: 'fi-g', port: 'gain' }, { from: 'fi-e3', to: 'fi-g', port: 'gain' }, { from: 'fi-g', to: 'sum' },
    { from: 'n', to: 'hi-f' }, { from: 'hi-f', to: 'hi-g' }, { from: 'hi-e1', to: 'hi-g', port: 'gain' }, { from: 'hi-e2', to: 'hi-g', port: 'gain' }, { from: 'hi-e3', to: 'hi-g', port: 'gain' }, { from: 'hi-g', to: 'hi-a' }, { from: 'f1', to: 'hi-a', port: 'gain' }, { from: 'hi-a', to: 'sum' },
    { from: 'f2', to: 'ti-f' }, { from: 'ti-f', to: 'ti-g' }, { from: 'ti-e', to: 'ti-g', port: 'gain' }, { from: 'ti-g', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'tone', to: 't>fi-f' }, { from: 't>fi-f', to: 'fi-f', port: 'freq' }, { from: 'tone', to: 't>f1' }, { from: 't>f1', to: 'f1', port: 'rate' }, { from: 'tone', to: 't>f2' }, { from: 't>f2', to: 'f2', port: 'rate' }, { from: 'tone', to: 't>hi-f' }, { from: 't>hi-f', to: 'hi-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — THING MADE': { group: 'LIGHT', project: 'dino', name: 'What you were making is whole', kind: 'perc', dur: 1.5, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'br-f', type: 'filter', name: 'the light gathers in it', ftype: 'bandpass', freq: 700, Q: 0.9, freqEnd: 3600, glide: 0.5 },
    { id: 'br-g', type: 'gain', name: 'the light gathers in it', gain: 0 },
    { id: 'br-e', type: 'env', name: 'the light gathers in it', peak: 1.4, attack: 0.2, decay: 0.75, sustain: 0, attackCurve: 'lin', floor: 0.042 },
    { id: 'a-o', type: 'osc', name: 'low C', wave: 'sine', freq: 261.63, level: 1 },
    { id: 'a-g', type: 'gain', name: 'low C', gain: 0 },
    { id: 'a-e', type: 'env', name: 'low C', peak: 0.18, attack: 0.06, decay: 0.85, sustain: 0, attackCurve: 'lin', floor: 0.0022 },
    { id: 'b-o', type: 'osc', name: 'the G over it', wave: 'sine', freq: 392, level: 1 },
    { id: 'b-g', type: 'gain', name: 'the G over it', gain: 0 },
    { id: 'b-e', type: 'env', name: 'the G over it', peak: 0.18, attack: 0.08, decay: 0.8, sustain: 0, attackCurve: 'lin', floor: 0.0022, delay: 0.1 },
    { id: 'c-o', type: 'osc', name: 'and the C: whole', wave: 'sine', freq: 523.25, level: 1 },
    { id: 'c-g', type: 'gain', name: 'and the C: whole', gain: 0 },
    { id: 'c-e', type: 'env', name: 'and the C: whole', peak: 0.19, attack: 0.1, decay: 0.95, sustain: 0, attackCurve: 'lin', floor: 0.0023, delay: 0.22 },
    { id: 'sh', type: 'gain', name: 'shimmer', gain: 0.4 },
    { id: 'x1-r', type: 'noise', name: 'trembling', freq: 19, steps: 1, loopLen: 1, rate: 1, level: 0.95 },
    { id: 'x1-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x1-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 2093, level: 1 },
    { id: 'x1-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x1-e', type: 'env', name: 'shimmer', peak: 0.62, attack: 0.16, decay: 0.8, sustain: 0, attackCurve: 'lin', floor: 0.0074, delay: 0.16 },
    { id: 'x1-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x2-r', type: 'noise', name: 'trembling', freq: 23, steps: 1, loopLen: 1.3, rate: 1, level: 0.95 },
    { id: 'x2-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x2-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 3136, level: 1 },
    { id: 'x2-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x2-e', type: 'env', name: 'shimmer', peak: 0.496, attack: 0.16, decay: 0.8, sustain: 0, attackCurve: 'lin', floor: 0.006, delay: 0.19 },
    { id: 'x2-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'x3-r', type: 'noise', name: 'trembling', freq: 31, steps: 1, loopLen: 0.7, rate: 1, level: 0.95 },
    { id: 'x3-l', type: 'filter', name: 'trembling, rounded', ftype: 'lowpass', freq: 26, Q: 0 },
    { id: 'x3-o', type: 'osc', name: 'shimmer', wave: 'sine', freq: 4186, level: 1 },
    { id: 'x3-g', type: 'gain', name: 'shimmer', gain: 0 },
    { id: 'x3-e', type: 'env', name: 'shimmer', peak: 0.341, attack: 0.16, decay: 0.8, sustain: 0, attackCurve: 'lin', floor: 0.0041, delay: 0.22 },
    { id: 'x3-t', type: 'gain', name: 'shimmer', gain: 0.35 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7500, Q: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.118 },
  ], cables: [
    { from: 'n', to: 'br-f' }, { from: 'br-f', to: 'br-g' }, { from: 'br-e', to: 'br-g', port: 'gain' }, { from: 'br-g', to: 'sum' },
    { from: 'a-o', to: 'a-g' }, { from: 'a-e', to: 'a-g', port: 'gain' }, { from: 'a-g', to: 'sum' },
    { from: 'b-o', to: 'b-g' }, { from: 'b-e', to: 'b-g', port: 'gain' }, { from: 'b-g', to: 'sum' },
    { from: 'c-o', to: 'c-g' }, { from: 'c-e', to: 'c-g', port: 'gain' }, { from: 'c-g', to: 'sum' },
    { from: 'sh', to: 'sum' },
    { from: 'x1-r', to: 'x1-l' },
    { from: 'x1-o', to: 'x1-g' }, { from: 'x1-e', to: 'x1-g', port: 'gain' }, { from: 'x1-g', to: 'x1-t' }, { from: 'x1-l', to: 'x1-t', port: 'gain' }, { from: 'x1-t', to: 'sh' },
    { from: 'x2-r', to: 'x2-l' },
    { from: 'x2-o', to: 'x2-g' }, { from: 'x2-e', to: 'x2-g', port: 'gain' }, { from: 'x2-g', to: 'x2-t' }, { from: 'x2-l', to: 'x2-t', port: 'gain' }, { from: 'x2-t', to: 'sh' },
    { from: 'x3-r', to: 'x3-l' },
    { from: 'x3-o', to: 'x3-g' }, { from: 'x3-e', to: 'x3-g', port: 'gain' }, { from: 'x3-g', to: 'x3-t' }, { from: 'x3-l', to: 'x3-t', port: 'gain' }, { from: 'x3-t', to: 'sh' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'out' },
  ] },
  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — DIGGING AND BUILDING (2026-12-27): the pick in the rock, the ore coming loose, a stone laid on a wall, a pointed log let into the ground, a building
  //  going up. Noise only, as THE HITS above. ORE COMES LOOSE: the lump falls 0.34 s after the crack. BUILDING RISES: knocks as its parts come together,
  //  and it stands at 1.5 s.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — PICK IN ROCK': { group: 'STONES', project: 'dino', name: 'A pick driven into rock (one blow)', kind: 'perc', dur: 0.55, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'cr-f', type: 'filter', name: 'the bite', ftype: 'bandpass', freq: 3100, Q: 0.5 },
    { id: 'cr-g', type: 'gain', name: 'the bite', gain: 0 },
    { id: 'cr-e', type: 'env', name: 'the bite', peak: 1.7, attack: 0, decay: 0.028, sustain: 0 },
    { id: 'r1-f', type: 'filter', name: 'its repeat', ftype: 'bandpass', freq: 4600, Q: 0.6 },
    { id: 'r1-g', type: 'gain', name: 'its repeat', gain: 0 },
    { id: 'r1-e', type: 'env', name: 'its repeat', peak: 0.8, attack: 0, decay: 0.018, sustain: 0 },
    { id: 'r1-d', type: 'delay', name: 'its repeat, how late', time: 0.0038, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'r2-f', type: 'filter', name: 'its second repeat', ftype: 'bandpass', freq: 1700, Q: 0.6 },
    { id: 'r2-g', type: 'gain', name: 'its second repeat', gain: 0 },
    { id: 'r2-e', type: 'env', name: 'its second repeat', peak: 0.7, attack: 0, decay: 0.028, sustain: 0 },
    { id: 'r2-d', type: 'delay', name: 'its second repeat, how late', time: 0.0105, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'kn-f', type: 'filter', name: 'the dull of the rock', ftype: 'bandpass', freq: 620, Q: 0.8 },
    { id: 'kn-g', type: 'gain', name: 'the dull of the rock', gain: 0 },
    { id: 'kn-e', type: 'env', name: 'the dull of the rock', peak: 1.9, attack: 0, decay: 0.08, sustain: 0 },
    { id: 'th-f', type: 'filter', name: 'the weight of the pick', ftype: 'lowpass', freq: 150, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'the weight of the pick', gain: 0 },
    { id: 'th-e', type: 'env', name: 'the weight of the pick', peak: 2.6, attack: 0, decay: 0.24, sustain: 0 },
    { id: 'ga', type: 'noise', name: 'chips', freq: 151, steps: 1, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'gb', type: 'noise', name: 'chips', freq: 67, steps: 1, loopLen: 1, rate: 1, level: 1 },
    { id: 'gr-f', type: 'filter', name: 'chips fly', ftype: 'bandpass', freq: 3500, Q: 0.6 },
    { id: 'gr-g', type: 'gain', name: 'chips fly', gain: 0 },
    { id: 'gr-e', type: 'env', name: 'chips fly', peak: 0.5, attack: 0.008, decay: 0.42, sustain: 0, floor: 0.002, delay: 0.03 },
    { id: 'gr-a', type: 'gain', name: 'chips fly', gain: 0.3 },
    { id: 'gr-b', type: 'gain', name: 'chips fly', gain: 0.35 },
    { id: 'pe-f', type: 'filter', name: 'and fall', ftype: 'bandpass', freq: 1900, Q: 0.8 },
    { id: 'pe-g', type: 'gain', name: 'and fall', gain: 0 },
    { id: 'pe-e1', type: 'env', name: 'and fall', peak: 0.3, attack: 0, decay: 0.03, sustain: 0, delay: 0.2 },
    { id: 'pe-e2', type: 'env', name: 'and fall', peak: 0.2, attack: 0, decay: 0.026, sustain: 0, delay: 0.3 },
    { id: 'pe-e3', type: 'env', name: 'and fall', peak: 0.13, attack: 0, decay: 0.022, sustain: 0, delay: 0.385 },
    { id: 'pe-d', type: 'delay', name: 'and fall, how late', time: 0.03, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>cr-f', type: 'math', name: 'tone moves it', mul: 700 },
    { id: 't>kn-f', type: 'math', name: 'tone moves it', mul: 150 },
    { id: 't>th-f', type: 'math', name: 'tone moves it', mul: 26 },
    { id: 't>r1-d', type: 'math', name: 'tone moves it', mul: 0.0013 },
    { id: 't>r2-d', type: 'math', name: 'tone moves it', mul: -0.004 },
    { id: 't>pe-d', type: 'math', name: 'tone moves it', mul: 0.028 },
    { id: 't>gr-f', type: 'math', name: 'tone moves it', mul: 600 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>kn-f', type: 'math', name: 'the throw moves it', mul: 90 },
    { id: 'd1>pe-f', type: 'math', name: 'the throw moves it', mul: 420 },
    { id: 'd1>n', type: 'math', name: 'the throw moves it', mul: 0.1 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 9500, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.11 },
    { id: 'out', type: 'out', name: 'output', gain: 0.47 },
  ], cables: [
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 'n2', to: 'r1-f' }, { from: 'r1-f', to: 'r1-g' }, { from: 'r1-e', to: 'r1-g', port: 'gain' }, { from: 'r1-g', to: 'r1-d' }, { from: 'r1-d', to: 'sum' },
    { from: 'n', to: 'r2-f' }, { from: 'r2-f', to: 'r2-g' }, { from: 'r2-e', to: 'r2-g', port: 'gain' }, { from: 'r2-g', to: 'r2-d' }, { from: 'r2-d', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'n3', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'sum' },
    { from: 'n2', to: 'gr-f' }, { from: 'gr-f', to: 'gr-g' }, { from: 'gr-e', to: 'gr-g', port: 'gain' }, { from: 'gr-g', to: 'gr-a' }, { from: 'ga', to: 'gr-a', port: 'gain' }, { from: 'gr-a', to: 'gr-b' }, { from: 'gb', to: 'gr-b', port: 'gain' }, { from: 'gr-b', to: 'sum' },
    { from: 'n', to: 'pe-f' }, { from: 'pe-f', to: 'pe-g' }, { from: 'pe-e1', to: 'pe-g', port: 'gain' }, { from: 'pe-e2', to: 'pe-g', port: 'gain' }, { from: 'pe-e3', to: 'pe-g', port: 'gain' }, { from: 'pe-g', to: 'pe-d' }, { from: 'pe-d', to: 'sum' },
    { from: 'tone', to: 't>cr-f' }, { from: 't>cr-f', to: 'cr-f', port: 'freq' }, { from: 'tone', to: 't>kn-f' }, { from: 't>kn-f', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't>th-f' }, { from: 't>th-f', to: 'th-f', port: 'freq' }, { from: 'tone', to: 't>r1-d' }, { from: 't>r1-d', to: 'r1-d', port: 'time' }, { from: 'tone', to: 't>r2-d' }, { from: 't>r2-d', to: 'r2-d', port: 'time' }, { from: 'tone', to: 't>pe-d' }, { from: 't>pe-d', to: 'pe-d', port: 'time' }, { from: 'tone', to: 't>gr-f' }, { from: 't>gr-f', to: 'gr-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>kn-f' }, { from: 'd1>kn-f', to: 'kn-f', port: 'freq' }, { from: 'd1', to: 'd1>pe-f' }, { from: 'd1>pe-f', to: 'pe-f', port: 'freq' }, { from: 'd1', to: 'd1>n' }, { from: 'd1>n', to: 'n', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — ORE COMES LOOSE': { group: 'STONES', project: 'dino', name: 'A lump of ore cracks loose and drops', kind: 'perc', dur: 1.5, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'cr-f', type: 'filter', name: 'it cracks loose', ftype: 'bandpass', freq: 1800, Q: 0.5 },
    { id: 'cr-g', type: 'gain', name: 'it cracks loose', gain: 0 },
    { id: 'cr-e1', type: 'env', name: 'it cracks loose', peak: 1.6, attack: 0, decay: 0.055, sustain: 0 },
    { id: 'cr-e2', type: 'env', name: 'it cracks loose', peak: 0.9, attack: 0, decay: 0.035, sustain: 0, delay: 0.013 },
    { id: 'cr-e3', type: 'env', name: 'it cracks loose', peak: 0.5, attack: 0, decay: 0.03, sustain: 0, delay: 0.05 },
    { id: 'bo-f', type: 'filter', name: 'the rock gives', ftype: 'bandpass', freq: 430, Q: 0.7 },
    { id: 'bo-g', type: 'gain', name: 'the rock gives', gain: 0 },
    { id: 'bo-e', type: 'env', name: 'the rock gives', peak: 1.7, attack: 0, decay: 0.16, sustain: 0 },
    { id: 'ro', type: 'noise', name: 'rough', freq: 53, steps: 1, loopLen: 1, rate: 1, level: 0.65 },
    { id: 'sl-f', type: 'filter', name: 'it slides out', ftype: 'bandpass', freq: 900, Q: 0.6 },
    { id: 'sl-g', type: 'gain', name: 'it slides out', gain: 0 },
    { id: 'sl-e', type: 'env', name: 'it slides out', peak: 0.75, attack: 0.05, decay: 0.24, sustain: 0, floor: 0.022, delay: 0.06 },
    { id: 'sl-a', type: 'gain', name: 'it slides out', gain: 0.45 },
    { id: 'k1-f', type: 'filter', name: 'it lands and rolls', ftype: 'bandpass', freq: 420, Q: 0.8 },
    { id: 'k1-g', type: 'gain', name: 'it lands and rolls', gain: 0 },
    { id: 'k1-e1', type: 'env', name: 'it lands and rolls', peak: 2, attack: 0, decay: 0.1, sustain: 0, delay: 0.34 },
    { id: 'k1-e2', type: 'env', name: 'it lands and rolls', peak: 1.4, attack: 0, decay: 0.08, sustain: 0, delay: 0.54 },
    { id: 'k1-e3', type: 'env', name: 'it lands and rolls', peak: 0.85, attack: 0, decay: 0.07, sustain: 0, delay: 0.69 },
    { id: 'k1-e4', type: 'env', name: 'it lands and rolls', peak: 0.45, attack: 0, decay: 0.06, sustain: 0, delay: 0.8 },
    { id: 'k1-d', type: 'delay', name: 'it lands and rolls, how late', time: 0.012, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'k2-f', type: 'filter', name: 'stone on stone', ftype: 'bandpass', freq: 1450, Q: 0.7 },
    { id: 'k2-g', type: 'gain', name: 'stone on stone', gain: 0 },
    { id: 'k2-e1', type: 'env', name: 'stone on stone', peak: 1, attack: 0, decay: 0.036, sustain: 0, delay: 0.34 },
    { id: 'k2-e2', type: 'env', name: 'stone on stone', peak: 0.7, attack: 0, decay: 0.036, sustain: 0, delay: 0.54 },
    { id: 'k2-e3', type: 'env', name: 'stone on stone', peak: 0.425, attack: 0, decay: 0.036, sustain: 0, delay: 0.69 },
    { id: 'k2-e4', type: 'env', name: 'stone on stone', peak: 0.225, attack: 0, decay: 0.036, sustain: 0, delay: 0.8 },
    { id: 'k2-d', type: 'delay', name: 'stone on stone, how late', time: 0.012, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'th-f', type: 'filter', name: 'onto the ground', ftype: 'lowpass', freq: 145, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'onto the ground', gain: 0 },
    { id: 'th-e1', type: 'env', name: 'onto the ground', peak: 1.4, attack: 0, decay: 0.2, sustain: 0 },
    { id: 'th-e2', type: 'env', name: 'onto the ground', peak: 2.4, attack: 0.002, decay: 0.22, sustain: 0, delay: 0.34 },
    { id: 'th-e3', type: 'env', name: 'onto the ground', peak: 1.1, attack: 0.002, decay: 0.16, sustain: 0, delay: 0.54 },
    { id: 'ga', type: 'noise', name: 'grit', freq: 101, steps: 1, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'gb', type: 'noise', name: 'grit', freq: 31, steps: 1, loopLen: 1, rate: 1, level: 1 },
    { id: 'gr-f', type: 'filter', name: 'grit runs after it', ftype: 'bandpass', freq: 3100, Q: 0.5 },
    { id: 'gr-g', type: 'gain', name: 'grit runs after it', gain: 0 },
    { id: 'gr-e', type: 'env', name: 'grit runs after it', peak: 0.8, attack: 0.02, decay: 1.2, sustain: 0, floor: 0.0048, delay: 0.02 },
    { id: 'gr-a', type: 'gain', name: 'grit runs after it', gain: 0.16 },
    { id: 'gr-b', type: 'gain', name: 'grit runs after it', gain: 0.25 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>cr-f', type: 'math', name: 'tone moves it', mul: 380 },
    { id: 't>k1-f', type: 'math', name: 'tone moves it', mul: 90 },
    { id: 't>k2-f', type: 'math', name: 'tone moves it', mul: 300 },
    { id: 't>sl-f', type: 'math', name: 'tone moves it', mul: -200 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>k1-f', type: 'math', name: 'the throw moves it', mul: 60 },
    { id: 'd1>gr-f', type: 'math', name: 'the throw moves it', mul: 500 },
    { id: 'd1>n3', type: 'math', name: 'the throw moves it', mul: 0.15 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 8000, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.11 },
    { id: 'out', type: 'out', name: 'output', gain: 0.47 },
  ], cables: [
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e1', to: 'cr-g', port: 'gain' }, { from: 'cr-e2', to: 'cr-g', port: 'gain' }, { from: 'cr-e3', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 'n2', to: 'bo-f' }, { from: 'bo-f', to: 'bo-g' }, { from: 'bo-e', to: 'bo-g', port: 'gain' }, { from: 'bo-g', to: 'sum' },
    { from: 'n3', to: 'sl-f' }, { from: 'sl-f', to: 'sl-g' }, { from: 'sl-e', to: 'sl-g', port: 'gain' }, { from: 'sl-g', to: 'sl-a' }, { from: 'ro', to: 'sl-a', port: 'gain' }, { from: 'sl-a', to: 'sum' },
    { from: 'n3', to: 'k1-f' }, { from: 'k1-f', to: 'k1-g' }, { from: 'k1-e1', to: 'k1-g', port: 'gain' }, { from: 'k1-e2', to: 'k1-g', port: 'gain' }, { from: 'k1-e3', to: 'k1-g', port: 'gain' }, { from: 'k1-e4', to: 'k1-g', port: 'gain' }, { from: 'k1-g', to: 'k1-d' }, { from: 'k1-d', to: 'sum' },
    { from: 'n2', to: 'k2-f' }, { from: 'k2-f', to: 'k2-g' }, { from: 'k2-e1', to: 'k2-g', port: 'gain' }, { from: 'k2-e2', to: 'k2-g', port: 'gain' }, { from: 'k2-e3', to: 'k2-g', port: 'gain' }, { from: 'k2-e4', to: 'k2-g', port: 'gain' }, { from: 'k2-g', to: 'k2-d' }, { from: 'k2-d', to: 'sum' },
    { from: 'n', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e1', to: 'th-g', port: 'gain' }, { from: 'th-e2', to: 'th-g', port: 'gain' }, { from: 'th-e3', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'sum' },
    { from: 'n', to: 'gr-f' }, { from: 'gr-f', to: 'gr-g' }, { from: 'gr-e', to: 'gr-g', port: 'gain' }, { from: 'gr-g', to: 'gr-a' }, { from: 'ga', to: 'gr-a', port: 'gain' }, { from: 'gr-a', to: 'gr-b' }, { from: 'gb', to: 'gr-b', port: 'gain' }, { from: 'gr-b', to: 'sum' },
    { from: 'tone', to: 't>cr-f' }, { from: 't>cr-f', to: 'cr-f', port: 'freq' }, { from: 'tone', to: 't>k1-f' }, { from: 't>k1-f', to: 'k1-f', port: 'freq' }, { from: 'tone', to: 't>k2-f' }, { from: 't>k2-f', to: 'k2-f', port: 'freq' }, { from: 'tone', to: 't>sl-f' }, { from: 't>sl-f', to: 'sl-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>k1-f' }, { from: 'd1>k1-f', to: 'k1-f', port: 'freq' }, { from: 'd1', to: 'd1>gr-f' }, { from: 'd1>gr-f', to: 'gr-f', port: 'freq' }, { from: 'd1', to: 'd1>n3' }, { from: 'd1>n3', to: 'n3', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — STONE LAID': { group: 'BUILDING', project: 'dino', name: 'A stone laid on a wall (its edge, then flat)', kind: 'perc', dur: 0.6, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'cr-f', type: 'filter', name: 'stone touches stone', ftype: 'bandpass', freq: 2050, Q: 0.55 },
    { id: 'cr-g', type: 'gain', name: 'stone touches stone', gain: 0 },
    { id: 'cr-e1', type: 'env', name: 'stone touches stone', peak: 1, attack: 0, decay: 0.03, sustain: 0 },
    { id: 'cr-e2', type: 'env', name: 'stone touches stone', peak: 0.85, attack: 0, decay: 0.032, sustain: 0, delay: 0.07 },
    { id: 'kn-f', type: 'filter', name: 'the knock', ftype: 'bandpass', freq: 590, Q: 0.8 },
    { id: 'kn-g', type: 'gain', name: 'the knock', gain: 0 },
    { id: 'kn-e1', type: 'env', name: 'the knock', peak: 1.8, attack: 0, decay: 0.08, sustain: 0 },
    { id: 'kn-e2', type: 'env', name: 'the knock', peak: 2.2, attack: 0, decay: 0.1, sustain: 0, delay: 0.07 },
    { id: 'th-f', type: 'filter', name: 'its weight', ftype: 'lowpass', freq: 155, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'its weight', gain: 0 },
    { id: 'th-e1', type: 'env', name: 'its weight', peak: 1.3, attack: 0, decay: 0.12, sustain: 0 },
    { id: 'th-e2', type: 'env', name: 'its weight', peak: 3, attack: 0.002, decay: 0.24, sustain: 0, delay: 0.07 },
    { id: 'ro', type: 'noise', name: 'rough', freq: 59, steps: 1, loopLen: 1, rate: 1, level: 0.65 },
    { id: 'ri-f', type: 'filter', name: 'ground into its place', ftype: 'bandpass', freq: 1150, Q: 0.6 },
    { id: 'ri-g', type: 'gain', name: 'ground into its place', gain: 0 },
    { id: 'ri-e', type: 'env', name: 'ground into its place', peak: 0.62, attack: 0.03, decay: 0.22, sustain: 0, floor: 0.019, delay: 0.12 },
    { id: 'ri-a', type: 'gain', name: 'ground into its place', gain: 0.42 },
    { id: 'ga', type: 'noise', name: 'grit', freq: 127, steps: 1, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'gr-f', type: 'filter', name: 'grit', ftype: 'bandpass', freq: 3300, Q: 0.6 },
    { id: 'gr-g', type: 'gain', name: 'grit', gain: 0 },
    { id: 'gr-e', type: 'env', name: 'grit', peak: 0.24, attack: 0.01, decay: 0.32, sustain: 0, floor: 0.0024, delay: 0.08 },
    { id: 'gr-a', type: 'gain', name: 'grit', gain: 0.3 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>cr-f', type: 'math', name: 'tone moves it', mul: 420 },
    { id: 't>kn-f', type: 'math', name: 'tone moves it', mul: 130 },
    { id: 't>ri-f', type: 'math', name: 'tone moves it', mul: 250 },
    { id: 't>th-f', type: 'math', name: 'tone moves it', mul: 25 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>kn-f', type: 'math', name: 'the throw moves it', mul: 80 },
    { id: 'd1>n2', type: 'math', name: 'the throw moves it', mul: 0.15 },
    { id: 'd2', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 1.1, rate: 1, level: 1 },
    { id: 'd2>ri-f', type: 'math', name: 'the throw moves it', mul: 200 },
    { id: 'd2>sum', type: 'math', name: 'the throw moves it', mul: 0.12 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7500, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.1 },
    { id: 'out', type: 'out', name: 'output', gain: 0.42 },
  ], cables: [
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e1', to: 'cr-g', port: 'gain' }, { from: 'cr-e2', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e1', to: 'kn-g', port: 'gain' }, { from: 'kn-e2', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'n3', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e1', to: 'th-g', port: 'gain' }, { from: 'th-e2', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'sum' },
    { from: 'n3', to: 'ri-f' }, { from: 'ri-f', to: 'ri-g' }, { from: 'ri-e', to: 'ri-g', port: 'gain' }, { from: 'ri-g', to: 'ri-a' }, { from: 'ro', to: 'ri-a', port: 'gain' }, { from: 'ri-a', to: 'sum' },
    { from: 'n', to: 'gr-f' }, { from: 'gr-f', to: 'gr-g' }, { from: 'gr-e', to: 'gr-g', port: 'gain' }, { from: 'gr-g', to: 'gr-a' }, { from: 'ga', to: 'gr-a', port: 'gain' }, { from: 'gr-a', to: 'sum' },
    { from: 'tone', to: 't>cr-f' }, { from: 't>cr-f', to: 'cr-f', port: 'freq' }, { from: 'tone', to: 't>kn-f' }, { from: 't>kn-f', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't>ri-f' }, { from: 't>ri-f', to: 'ri-f', port: 'freq' }, { from: 'tone', to: 't>th-f' }, { from: 't>th-f', to: 'th-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>kn-f' }, { from: 'd1>kn-f', to: 'kn-f', port: 'freq' }, { from: 'd1', to: 'd1>n2' }, { from: 'd1>n2', to: 'n2', port: 'rate' },
    { from: 'd2', to: 'd2>ri-f' }, { from: 'd2>ri-f', to: 'ri-f', port: 'freq' }, { from: 'd2', to: 'd2>sum' }, { from: 'd2>sum', to: 'sum', port: 'gain' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — LOG SET': { group: 'BUILDING', project: 'dino', name: 'A pointed log let down into the ground beside the last one', kind: 'perc', dur: 0.85, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'th-f', type: 'filter', name: 'thump into the earth', ftype: 'lowpass', freq: 112, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'thump into the earth', gain: 0 },
    { id: 'th-e1', type: 'env', name: 'thump into the earth', peak: 3.4, attack: 0, decay: 0.55, sustain: 0 },
    { id: 'th-e2', type: 'env', name: 'thump into the earth', peak: 1.3, attack: 0.006, decay: 0.3, sustain: 0, delay: 0.19 },
    { id: 'bo-f', type: 'filter', name: 'the wood of it', ftype: 'bandpass', freq: 235, Q: 0.8 },
    { id: 'bo-g', type: 'gain', name: 'the wood of it', gain: 0 },
    { id: 'bo-e1', type: 'env', name: 'the wood of it', peak: 2.3, attack: 0, decay: 0.28, sustain: 0 },
    { id: 'bo-e2', type: 'env', name: 'the wood of it', peak: 0.7, attack: 0.004, decay: 0.16, sustain: 0, delay: 0.19 },
    { id: 'ct-f', type: 'filter', name: 'the foot strikes', ftype: 'bandpass', freq: 720, Q: 0.5 },
    { id: 'ct-g', type: 'gain', name: 'the foot strikes', gain: 0 },
    { id: 'ct-e', type: 'env', name: 'the foot strikes', peak: 1.2, attack: 0, decay: 0.07, sustain: 0 },
    { id: 'ro', type: 'noise', name: 'bark', freq: 47, steps: 1, loopLen: 1, rate: 1, level: 0.6 },
    { id: 'ru-f', type: 'filter', name: 'against its neighbour', ftype: 'bandpass', freq: 980, Q: 0.6 },
    { id: 'ru-g', type: 'gain', name: 'against its neighbour', gain: 0 },
    { id: 'ru-e', type: 'env', name: 'against its neighbour', peak: 0.7, attack: 0.03, decay: 0.2, sustain: 0, floor: 0.021, delay: 0.09 },
    { id: 'ru-a', type: 'gain', name: 'against its neighbour', gain: 0.45 },
    { id: 'k2-f', type: 'filter', name: 'and knocks it', ftype: 'bandpass', freq: 560, Q: 0.8 },
    { id: 'k2-g', type: 'gain', name: 'and knocks it', gain: 0 },
    { id: 'k2-e', type: 'env', name: 'and knocks it', peak: 1, attack: 0.001, decay: 0.09, sustain: 0, delay: 0.19 },
    { id: 'ga', type: 'noise', name: 'grit', freq: 127, steps: 1, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'gb', type: 'noise', name: 'grit', freq: 47, steps: 1, loopLen: 1, rate: 1, level: 1 },
    { id: 'gr-f', type: 'filter', name: 'earth pressed aside', ftype: 'bandpass', freq: 1900, Q: 0.5 },
    { id: 'gr-g', type: 'gain', name: 'earth pressed aside', gain: 0 },
    { id: 'gr-e', type: 'env', name: 'earth pressed aside', peak: 0.6, attack: 0.012, decay: 0.6, sustain: 0, floor: 0.0024, delay: 0.006 },
    { id: 'gr-a', type: 'gain', name: 'earth pressed aside', gain: 0.3 },
    { id: 'gr-b', type: 'gain', name: 'earth pressed aside', gain: 0.4 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>th-f', type: 'math', name: 'tone moves it', mul: 18 },
    { id: 't>bo-f', type: 'math', name: 'tone moves it', mul: 45 },
    { id: 't>ct-f', type: 'math', name: 'tone moves it', mul: 200 },
    { id: 't>ru-f', type: 'math', name: 'tone moves it', mul: 230 },
    { id: 't>gr-f', type: 'math', name: 'tone moves it', mul: 400 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>bo-f', type: 'math', name: 'the throw moves it', mul: 35 },
    { id: 'd1>k2-f', type: 'math', name: 'the throw moves it', mul: 120 },
    { id: 'd1>n3', type: 'math', name: 'the throw moves it', mul: 0.12 },
    { id: 'd2', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 1.1, rate: 1, level: 1 },
    { id: 'd2>ct-f', type: 'math', name: 'the throw moves it', mul: 140 },
    { id: 'd2>sum', type: 'math', name: 'the throw moves it', mul: 0.12 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 4600, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.1 },
    { id: 'out', type: 'out', name: 'output', gain: 0.54 },
  ], cables: [
    { from: 'n3', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e1', to: 'th-g', port: 'gain' }, { from: 'th-e2', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'sum' },
    { from: 'n2', to: 'bo-f' }, { from: 'bo-f', to: 'bo-g' }, { from: 'bo-e1', to: 'bo-g', port: 'gain' }, { from: 'bo-e2', to: 'bo-g', port: 'gain' }, { from: 'bo-g', to: 'sum' },
    { from: 'n', to: 'ct-f' }, { from: 'ct-f', to: 'ct-g' }, { from: 'ct-e', to: 'ct-g', port: 'gain' }, { from: 'ct-g', to: 'sum' },
    { from: 'n2', to: 'ru-f' }, { from: 'ru-f', to: 'ru-g' }, { from: 'ru-e', to: 'ru-g', port: 'gain' }, { from: 'ru-g', to: 'ru-a' }, { from: 'ro', to: 'ru-a', port: 'gain' }, { from: 'ru-a', to: 'sum' },
    { from: 'n', to: 'k2-f' }, { from: 'k2-f', to: 'k2-g' }, { from: 'k2-e', to: 'k2-g', port: 'gain' }, { from: 'k2-g', to: 'sum' },
    { from: 'n', to: 'gr-f' }, { from: 'gr-f', to: 'gr-g' }, { from: 'gr-e', to: 'gr-g', port: 'gain' }, { from: 'gr-g', to: 'gr-a' }, { from: 'ga', to: 'gr-a', port: 'gain' }, { from: 'gr-a', to: 'gr-b' }, { from: 'gb', to: 'gr-b', port: 'gain' }, { from: 'gr-b', to: 'sum' },
    { from: 'tone', to: 't>th-f' }, { from: 't>th-f', to: 'th-f', port: 'freq' }, { from: 'tone', to: 't>bo-f' }, { from: 't>bo-f', to: 'bo-f', port: 'freq' }, { from: 'tone', to: 't>ct-f' }, { from: 't>ct-f', to: 'ct-f', port: 'freq' }, { from: 'tone', to: 't>ru-f' }, { from: 't>ru-f', to: 'ru-f', port: 'freq' }, { from: 'tone', to: 't>gr-f' }, { from: 't>gr-f', to: 'gr-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>bo-f' }, { from: 'd1>bo-f', to: 'bo-f', port: 'freq' }, { from: 'd1', to: 'd1>k2-f' }, { from: 'd1>k2-f', to: 'k2-f', port: 'freq' }, { from: 'd1', to: 'd1>n3' }, { from: 'd1>n3', to: 'n3', port: 'rate' },
    { from: 'd2', to: 'd2>ct-f' }, { from: 'd2>ct-f', to: 'ct-f', port: 'freq' }, { from: 'd2', to: 'd2>sum' }, { from: 'd2>sum', to: 'sum', port: 'gain' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — BUILDING RISES': { group: 'BUILDING', project: 'dino', name: 'A building comes together out of its parts, and stands (1.5 s)', kind: 'perc', dur: 2.3, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'ro', type: 'noise', name: 'rough', freq: 37, steps: 1, loopLen: 1.3, rate: 1, level: 0.5 },
    { id: 'ea-f', type: 'filter', name: 'the ground under it', ftype: 'lowpass', freq: 190, Q: 0.7 },
    { id: 'ea-g', type: 'gain', name: 'the ground under it', gain: 0 },
    { id: 'ea-e', type: 'env', name: 'the ground under it', peak: 1.3, attack: 1.2, decay: 0.5, sustain: 0, attackCurve: 'lin', floor: 0.039 },
    { id: 'ti-f', type: 'filter', name: 'timbers slide home', ftype: 'bandpass', freq: 760, Q: 0.6 },
    { id: 'ti-g', type: 'gain', name: 'timbers slide home', gain: 0 },
    { id: 'ti-e', type: 'env', name: 'timbers slide home', peak: 0.45, attack: 1, decay: 0.4, sustain: 0, attackCurve: 'lin', floor: 0.023 },
    { id: 'ti-a', type: 'gain', name: 'timbers slide home', gain: 0.45 },
    { id: 'k1-f', type: 'filter', name: 'part after part', ftype: 'bandpass', freq: 450, Q: 0.8 },
    { id: 'k1-g', type: 'gain', name: 'part after part', gain: 0 },
    { id: 'k1-e1', type: 'env', name: 'part after part', peak: 1, attack: 0, decay: 0.09, sustain: 0, delay: 0.02 },
    { id: 'k1-e2', type: 'env', name: 'part after part', peak: 0.9, attack: 0, decay: 0.08, sustain: 0, delay: 0.31 },
    { id: 'k1-e3', type: 'env', name: 'part after part', peak: 1.2, attack: 0, decay: 0.09, sustain: 0, delay: 0.56 },
    { id: 'k1-e4', type: 'env', name: 'part after part', peak: 0.9, attack: 0, decay: 0.08, sustain: 0, delay: 0.74 },
    { id: 'k1-e5', type: 'env', name: 'part after part', peak: 1.3, attack: 0, decay: 0.09, sustain: 0, delay: 0.98 },
    { id: 'k1-e6', type: 'env', name: 'part after part', peak: 1.1, attack: 0, decay: 0.08, sustain: 0, delay: 1.16 },
    { id: 'k1-e7', type: 'env', name: 'part after part', peak: 1, attack: 0, decay: 0.08, sustain: 0, delay: 1.31 },
    { id: 'k1-d', type: 'delay', name: 'part after part, how late', time: 0.02, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'k2-f', type: 'filter', name: 'part after part', ftype: 'bandpass', freq: 1350, Q: 0.6 },
    { id: 'k2-g', type: 'gain', name: 'part after part', gain: 0 },
    { id: 'k2-e1', type: 'env', name: 'part after part', peak: 0.42, attack: 0, decay: 0.034, sustain: 0, delay: 0.024 },
    { id: 'k2-e2', type: 'env', name: 'part after part', peak: 0.378, attack: 0, decay: 0.034, sustain: 0, delay: 0.314 },
    { id: 'k2-e3', type: 'env', name: 'part after part', peak: 0.504, attack: 0, decay: 0.034, sustain: 0, delay: 0.564 },
    { id: 'k2-e4', type: 'env', name: 'part after part', peak: 0.378, attack: 0, decay: 0.034, sustain: 0, delay: 0.744 },
    { id: 'k2-e5', type: 'env', name: 'part after part', peak: 0.546, attack: 0, decay: 0.034, sustain: 0, delay: 0.984 },
    { id: 'k2-e6', type: 'env', name: 'part after part', peak: 0.462, attack: 0, decay: 0.034, sustain: 0, delay: 1.164 },
    { id: 'k2-e7', type: 'env', name: 'part after part', peak: 0.42, attack: 0, decay: 0.034, sustain: 0, delay: 1.314 },
    { id: 'k2-d', type: 'delay', name: 'part after part, how late', time: 0.02, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'th-f', type: 'filter', name: 'it stands', ftype: 'lowpass', freq: 125, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'it stands', gain: 0 },
    { id: 'th-e', type: 'env', name: 'it stands', peak: 3.6, attack: 0.003, decay: 0.5, sustain: 0, delay: 1.5 },
    { id: 'kn-f', type: 'filter', name: 'it stands', ftype: 'bandpass', freq: 330, Q: 0.8 },
    { id: 'kn-g', type: 'gain', name: 'it stands', gain: 0 },
    { id: 'kn-e', type: 'env', name: 'it stands', peak: 2.6, attack: 0.001, decay: 0.24, sustain: 0, delay: 1.5 },
    { id: 'cr-f', type: 'filter', name: 'it stands', ftype: 'bandpass', freq: 1000, Q: 0.5 },
    { id: 'cr-g', type: 'gain', name: 'it stands', gain: 0 },
    { id: 'cr-e', type: 'env', name: 'it stands', peak: 1.2, attack: 0, decay: 0.07, sustain: 0, delay: 1.5 },
    { id: 'li-f', type: 'filter', name: 'the light it came in', ftype: 'bandpass', freq: 500, Q: 1, freqEnd: 3200, glide: 1.4 },
    { id: 'li-g', type: 'gain', name: 'the light it came in', gain: 0 },
    { id: 'li-e', type: 'env', name: 'the light it came in', peak: 0.3, attack: 1.1, decay: 0.6, sustain: 0, attackCurve: 'lin', floor: 0.009 },
    { id: 'lt', type: 'gain', name: 'the light it came in', gain: 0.05 },
    { id: 'lc-o', type: 'osc', name: 'low C, under it', wave: 'sine', freq: 130.8, freqMod: 1, level: 1 },
    { id: 'lc-g', type: 'gain', name: 'low C, under it', gain: 0 },
    { id: 'lc-e', type: 'env', name: 'low C, under it', peak: 1, attack: 1.2, decay: 0.7, sustain: 0, attackCurve: 'lin', floor: 0.012 },
    { id: 'lc-b', type: 'env', name: 'low C, under it bends', peak: 130.8, attack: 1.45, decay: 0.01, sustain: 1, attackCurve: 'lin', release: 0.02, hold: 0.45 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>k1-f', type: 'math', name: 'tone moves it', mul: 90 },
    { id: 't>k2-f', type: 'math', name: 'tone moves it', mul: 260 },
    { id: 't>k1-d', type: 'math', name: 'tone moves it', mul: 0.018 },
    { id: 't>k2-d', type: 'math', name: 'tone moves it', mul: 0.018 },
    { id: 't>kn-f', type: 'math', name: 'tone moves it', mul: 40 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>k1-f', type: 'math', name: 'the throw moves it', mul: 60 },
    { id: 'd1>ti-f', type: 'math', name: 'the throw moves it', mul: 160 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 6000, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.1 },
    { id: 'out', type: 'out', name: 'output', gain: 0.42 },
  ], cables: [
    { from: 'n3', to: 'ea-f' }, { from: 'ea-f', to: 'ea-g' }, { from: 'ea-e', to: 'ea-g', port: 'gain' }, { from: 'ea-g', to: 'sum' },
    { from: 'n2', to: 'ti-f' }, { from: 'ti-f', to: 'ti-g' }, { from: 'ti-e', to: 'ti-g', port: 'gain' }, { from: 'ti-g', to: 'ti-a' }, { from: 'ro', to: 'ti-a', port: 'gain' }, { from: 'ti-a', to: 'sum' },
    { from: 'n2', to: 'k1-f' }, { from: 'k1-f', to: 'k1-g' }, { from: 'k1-e1', to: 'k1-g', port: 'gain' }, { from: 'k1-e2', to: 'k1-g', port: 'gain' }, { from: 'k1-e3', to: 'k1-g', port: 'gain' }, { from: 'k1-e4', to: 'k1-g', port: 'gain' }, { from: 'k1-e5', to: 'k1-g', port: 'gain' }, { from: 'k1-e6', to: 'k1-g', port: 'gain' }, { from: 'k1-e7', to: 'k1-g', port: 'gain' }, { from: 'k1-g', to: 'k1-d' }, { from: 'k1-d', to: 'sum' },
    { from: 'n', to: 'k2-f' }, { from: 'k2-f', to: 'k2-g' }, { from: 'k2-e1', to: 'k2-g', port: 'gain' }, { from: 'k2-e2', to: 'k2-g', port: 'gain' }, { from: 'k2-e3', to: 'k2-g', port: 'gain' }, { from: 'k2-e4', to: 'k2-g', port: 'gain' }, { from: 'k2-e5', to: 'k2-g', port: 'gain' }, { from: 'k2-e6', to: 'k2-g', port: 'gain' }, { from: 'k2-e7', to: 'k2-g', port: 'gain' }, { from: 'k2-g', to: 'k2-d' }, { from: 'k2-d', to: 'sum' },
    { from: 'n3', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 'n', to: 'li-f' }, { from: 'li-f', to: 'li-g' }, { from: 'li-e', to: 'li-g', port: 'gain' }, { from: 'li-g', to: 'sum' },
    { from: 'lt', to: 'sum' },
    { from: 'lc-o', to: 'lc-g' }, { from: 'lc-e', to: 'lc-g', port: 'gain' }, { from: 'lc-b', to: 'lc-o', port: 'freq' }, { from: 'lc-g', to: 'lt' },
    { from: 'tone', to: 't>k1-f' }, { from: 't>k1-f', to: 'k1-f', port: 'freq' }, { from: 'tone', to: 't>k2-f' }, { from: 't>k2-f', to: 'k2-f', port: 'freq' }, { from: 'tone', to: 't>k1-d' }, { from: 't>k1-d', to: 'k1-d', port: 'time' }, { from: 'tone', to: 't>k2-d' }, { from: 't>k2-d', to: 'k2-d', port: 'time' }, { from: 'tone', to: 't>kn-f' }, { from: 't>kn-f', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>k1-f' }, { from: 'd1>k1-f', to: 'k1-f', port: 'freq' }, { from: 'd1', to: 'd1>ti-f' }, { from: 'd1>ti-f', to: 'ti-f', port: 'freq' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — THE STATIONS (2026-12-27): the workbench, the crate, the smelter, the fabricator. A blow and a stroke are noise; only BAR DONE rings, as a bar of iron does,
  //  briefly and on no one note. CRATE OPENS: the lid is back at 0.46 s; CRATE SHUTS: it is down at 0.20 s. SMELTER BURNS and FABRICATOR PRINTS go on until the game lets go of them.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — BENCH KNOCK': { group: 'STATIONS', project: 'dino', name: 'A mallet on the workbench (one blow)', kind: 'perc', dur: 0.4, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'cr-f', type: 'filter', name: 'the clap of it', ftype: 'bandpass', freq: 1750, Q: 0.5 },
    { id: 'cr-g', type: 'gain', name: 'the clap of it', gain: 0 },
    { id: 'cr-e', type: 'env', name: 'the clap of it', peak: 1.7, attack: 0, decay: 0.042, sustain: 0 },
    { id: 'r1-f', type: 'filter', name: 'its repeat', ftype: 'bandpass', freq: 2700, Q: 0.7 },
    { id: 'r1-g', type: 'gain', name: 'its repeat', gain: 0 },
    { id: 'r1-e', type: 'env', name: 'its repeat', peak: 0.7, attack: 0, decay: 0.022, sustain: 0 },
    { id: 'r1-d', type: 'delay', name: 'its repeat, how late', time: 0.0052, feedback: 0, tone: 9000, wet: 1, dry: 0 },
    { id: 'kn-f', type: 'filter', name: 'dry knock', ftype: 'bandpass', freq: 520, Q: 0.9 },
    { id: 'kn-g', type: 'gain', name: 'dry knock', gain: 0 },
    { id: 'kn-e', type: 'env', name: 'dry knock', peak: 2, attack: 0, decay: 0.1, sustain: 0 },
    { id: 'bo-f', type: 'filter', name: 'the bench under it', ftype: 'lowpass', freq: 230, Q: 0.8 },
    { id: 'bo-g', type: 'gain', name: 'the bench under it', gain: 0 },
    { id: 'bo-e', type: 'env', name: 'the bench under it', peak: 2, attack: 0, decay: 0.17, sustain: 0 },
    { id: 'ra', type: 'noise', name: 'things on the bench', freq: 89, steps: 1, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'rt-f', type: 'filter', name: 'what lies on it jumps', ftype: 'bandpass', freq: 2600, Q: 0.8 },
    { id: 'rt-g', type: 'gain', name: 'what lies on it jumps', gain: 0 },
    { id: 'rt-e', type: 'env', name: 'what lies on it jumps', peak: 0.3, attack: 0.004, decay: 0.09, sustain: 0, delay: 0.03 },
    { id: 'rt-a', type: 'gain', name: 'what lies on it jumps', gain: 0.2 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>cr-f', type: 'math', name: 'tone moves it', mul: 420 },
    { id: 't>kn-f', type: 'math', name: 'tone moves it', mul: 120 },
    { id: 't>bo-f', type: 'math', name: 'tone moves it', mul: 34 },
    { id: 't>r1-d', type: 'math', name: 'tone moves it', mul: 0.0018 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>kn-f', type: 'math', name: 'the throw moves it', mul: 70 },
    { id: 'd1>n2', type: 'math', name: 'the throw moves it', mul: 0.12 },
    { id: 'd2', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 1.1, rate: 1, level: 1 },
    { id: 'd2>cr-f', type: 'math', name: 'the throw moves it', mul: 260 },
    { id: 'd2>sum', type: 'math', name: 'the throw moves it', mul: 0.12 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 6500, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.08 },
    { id: 'out', type: 'out', name: 'output', gain: 0.5 },
  ], cables: [
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 'n2', to: 'r1-f' }, { from: 'r1-f', to: 'r1-g' }, { from: 'r1-e', to: 'r1-g', port: 'gain' }, { from: 'r1-g', to: 'r1-d' }, { from: 'r1-d', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'n3', to: 'bo-f' }, { from: 'bo-f', to: 'bo-g' }, { from: 'bo-e', to: 'bo-g', port: 'gain' }, { from: 'bo-g', to: 'sum' },
    { from: 'n', to: 'rt-f' }, { from: 'rt-f', to: 'rt-g' }, { from: 'rt-e', to: 'rt-g', port: 'gain' }, { from: 'rt-g', to: 'rt-a' }, { from: 'ra', to: 'rt-a', port: 'gain' }, { from: 'rt-a', to: 'sum' },
    { from: 'tone', to: 't>cr-f' }, { from: 't>cr-f', to: 'cr-f', port: 'freq' }, { from: 'tone', to: 't>kn-f' }, { from: 't>kn-f', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't>bo-f' }, { from: 't>bo-f', to: 'bo-f', port: 'freq' }, { from: 'tone', to: 't>r1-d' }, { from: 't>r1-d', to: 'r1-d', port: 'time' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>kn-f' }, { from: 'd1>kn-f', to: 'kn-f', port: 'freq' }, { from: 'd1', to: 'd1>n2' }, { from: 'd1>n2', to: 'n2', port: 'rate' },
    { from: 'd2', to: 'd2>cr-f' }, { from: 'd2>cr-f', to: 'cr-f', port: 'freq' }, { from: 'd2', to: 'd2>sum' }, { from: 'd2>sum', to: 'sum', port: 'gain' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — SAW STROKE': { group: 'STATIONS', project: 'dino', name: 'One stroke of a hand saw through a log', kind: 'perc', dur: 0.6, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'te', type: 'noise', name: 'teeth', freq: 230, steps: 1, loopLen: 1, rate: 0.5, level: 1 },
    { id: 't2', type: 'noise', name: 'teeth', freq: 137, steps: 1, loopLen: 1.3, rate: 0.5, level: 0.8 },
    { id: 'sp', type: 'env', name: 'how fast the blade goes', peak: 0.75, attack: 0.16, decay: 0.3, sustain: 0, attackCurve: 'lin', floor: 0.22 },
    { id: 'ra-f', type: 'filter', name: 'teeth through wood', ftype: 'bandpass', freq: 1500, Q: 0.7 },
    { id: 'ra-g', type: 'gain', name: 'teeth through wood', gain: 0 },
    { id: 'ra-e', type: 'env', name: 'teeth through wood', peak: 0.9, attack: 0.16, decay: 0.24, sustain: 0, attackCurve: 'lin', floor: 0.027 },
    { id: 'hi-f', type: 'filter', name: 'the blade', ftype: 'bandpass', freq: 3400, Q: 0.7 },
    { id: 'hi-g', type: 'gain', name: 'the blade', gain: 0 },
    { id: 'hi-e', type: 'env', name: 'the blade', peak: 0.4, attack: 0.16, decay: 0.24, sustain: 0, attackCurve: 'lin', floor: 0.012 },
    { id: 'hi-a', type: 'gain', name: 'the blade', gain: 0.4 },
    { id: 'bo-f', type: 'filter', name: 'the log hums along', ftype: 'bandpass', freq: 470, Q: 1 },
    { id: 'bo-g', type: 'gain', name: 'the log hums along', gain: 0 },
    { id: 'bo-e', type: 'env', name: 'the log hums along', peak: 0.7, attack: 0.16, decay: 0.24, sustain: 0, attackCurve: 'lin', floor: 0.021 },
    { id: 'bo-a', type: 'gain', name: 'the log hums along', gain: 0.5 },
    { id: 'du-f', type: 'filter', name: 'dust falls', ftype: 'bandpass', freq: 4200, Q: 0.6 },
    { id: 'du-g', type: 'gain', name: 'dust falls', gain: 0 },
    { id: 'du-e', type: 'env', name: 'dust falls', peak: 0.07, attack: 0.1, decay: 0.26, sustain: 0, floor: 0.0021, delay: 0.2 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>te', type: 'math', name: 'tone moves it', mul: 0.14 },
    { id: 't>t2', type: 'math', name: 'tone moves it', mul: 0.1 },
    { id: 't>ra-f', type: 'math', name: 'tone moves it', mul: 260 },
    { id: 't>bo-f', type: 'math', name: 'tone moves it', mul: 60 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>ra-f', type: 'math', name: 'the throw moves it', mul: 160 },
    { id: 'd1>te', type: 'math', name: 'the throw moves it', mul: 0.08 },
    { id: 'd1>sum', type: 'math', name: 'the throw moves it', mul: 0.1 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 6500, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.05 },
    { id: 'out', type: 'out', name: 'output', gain: 0.46 },
  ], cables: [
    { from: 'sp', to: 'te', port: 'rate' }, { from: 'sp', to: 't2', port: 'rate' },
    { from: 'te', to: 'ra-f' }, { from: 't2', to: 'ra-f' }, { from: 'ra-f', to: 'ra-g' }, { from: 'ra-e', to: 'ra-g', port: 'gain' }, { from: 'ra-g', to: 'sum' },
    { from: 'n', to: 'hi-f' }, { from: 'hi-f', to: 'hi-g' }, { from: 'hi-e', to: 'hi-g', port: 'gain' }, { from: 'hi-g', to: 'hi-a' }, { from: 'te', to: 'hi-a', port: 'gain' }, { from: 'hi-a', to: 'sum' },
    { from: 'n2', to: 'bo-f' }, { from: 'bo-f', to: 'bo-g' }, { from: 'bo-e', to: 'bo-g', port: 'gain' }, { from: 'bo-g', to: 'bo-a' }, { from: 't2', to: 'bo-a', port: 'gain' }, { from: 'bo-a', to: 'sum' },
    { from: 'n3', to: 'du-f' }, { from: 'du-f', to: 'du-g' }, { from: 'du-e', to: 'du-g', port: 'gain' }, { from: 'du-g', to: 'sum' },
    { from: 'tone', to: 't>te' }, { from: 't>te', to: 'te', port: 'rate' }, { from: 'tone', to: 't>t2' }, { from: 't>t2', to: 't2', port: 'rate' }, { from: 'tone', to: 't>ra-f' }, { from: 't>ra-f', to: 'ra-f', port: 'freq' }, { from: 'tone', to: 't>bo-f' }, { from: 't>bo-f', to: 'bo-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>ra-f' }, { from: 'd1>ra-f', to: 'ra-f', port: 'freq' }, { from: 'd1', to: 'd1>te' }, { from: 'd1>te', to: 'te', port: 'rate' }, { from: 'd1', to: 'd1>sum' }, { from: 'd1>sum', to: 'sum', port: 'gain' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — CRATE OPENS': { group: 'STATIONS', project: 'dino', name: 'The lid of a wooden crate lifted back', kind: 'perc', dur: 0.8, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'la-f', type: 'filter', name: 'the lid comes free', ftype: 'bandpass', freq: 1350, Q: 0.6 },
    { id: 'la-g', type: 'gain', name: 'the lid comes free', gain: 0 },
    { id: 'la-e1', type: 'env', name: 'the lid comes free', peak: 0.9, attack: 0, decay: 0.035, sustain: 0 },
    { id: 'la-e2', type: 'env', name: 'the lid comes free', peak: 0.5, attack: 0, decay: 0.03, sustain: 0, delay: 0.055 },
    { id: 'lb-f', type: 'filter', name: 'the box behind it', ftype: 'bandpass', freq: 330, Q: 1.1 },
    { id: 'lb-g', type: 'gain', name: 'the box behind it', gain: 0 },
    { id: 'lb-e', type: 'env', name: 'the box behind it', peak: 1.4, attack: 0, decay: 0.11, sustain: 0 },
    { id: 'st', type: 'noise', name: 'stick and slip', freq: 59, steps: 1, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'ji', type: 'noise', name: 'never evenly', freq: 13, steps: 1, loopLen: 1, rate: 1, level: 0.2 },
    { id: 'ck-f', type: 'filter', name: 'its rope hinge', ftype: 'bandpass', freq: 560, Q: 2.4 },
    { id: 'ck-g', type: 'gain', name: 'its rope hinge', gain: 0 },
    { id: 'ck-e', type: 'env', name: 'its rope hinge', peak: 1.5, attack: 0.08, decay: 0.22, sustain: 0, attackCurve: 'lin', floor: 0.15, delay: 0.09 },
    { id: 'sl-f', type: 'filter', name: 'it swings up', ftype: 'bandpass', freq: 1500, Q: 0.6 },
    { id: 'sl-g', type: 'gain', name: 'it swings up', gain: 0 },
    { id: 'sl-e', type: 'env', name: 'it swings up', peak: 0.14, attack: 0.16, decay: 0.2, sustain: 0, floor: 0.007, delay: 0.05 },
    { id: 'kn-f', type: 'filter', name: 'it leans back', ftype: 'bandpass', freq: 420, Q: 0.9 },
    { id: 'kn-g', type: 'gain', name: 'it leans back', gain: 0 },
    { id: 'kn-e1', type: 'env', name: 'it leans back', peak: 1.7, attack: 0, decay: 0.12, sustain: 0, delay: 0.46 },
    { id: 'kn-e2', type: 'env', name: 'it leans back', peak: 0.6, attack: 0, decay: 0.08, sustain: 0, delay: 0.54 },
    { id: 'kc-f', type: 'filter', name: 'wood on wood', ftype: 'bandpass', freq: 1150, Q: 0.6 },
    { id: 'kc-g', type: 'gain', name: 'wood on wood', gain: 0 },
    { id: 'kc-e', type: 'env', name: 'wood on wood', peak: 0.6, attack: 0, decay: 0.035, sustain: 0, delay: 0.46 },
    { id: 'th-f', type: 'filter', name: 'the box takes it', ftype: 'lowpass', freq: 210, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'the box takes it', gain: 0 },
    { id: 'th-e', type: 'env', name: 'the box takes it', peak: 1.4, attack: 0, decay: 0.16, sustain: 0, delay: 0.46 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>la-f', type: 'math', name: 'tone moves it', mul: 300 },
    { id: 't>st', type: 'math', name: 'tone moves it', mul: 0.18 },
    { id: 't>ck-f', type: 'math', name: 'tone moves it', mul: 90 },
    { id: 't>kn-f', type: 'math', name: 'tone moves it', mul: 80 },
    { id: 't>lb-f', type: 'math', name: 'tone moves it', mul: 40 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>ck-f', type: 'math', name: 'the throw moves it', mul: 60 },
    { id: 'd1>kc-f', type: 'math', name: 'the throw moves it', mul: 180 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 5500, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.06 },
    { id: 'out', type: 'out', name: 'output', gain: 0.46 },
  ], cables: [
    { from: 'n', to: 'la-f' }, { from: 'la-f', to: 'la-g' }, { from: 'la-e1', to: 'la-g', port: 'gain' }, { from: 'la-e2', to: 'la-g', port: 'gain' }, { from: 'la-g', to: 'sum' },
    { from: 'n2', to: 'lb-f' }, { from: 'lb-f', to: 'lb-g' }, { from: 'lb-e', to: 'lb-g', port: 'gain' }, { from: 'lb-g', to: 'sum' },
    { from: 'ji', to: 'st', port: 'rate' },
    { from: 'st', to: 'ck-f' }, { from: 'ck-f', to: 'ck-g' }, { from: 'ck-e', to: 'ck-g', port: 'gain' }, { from: 'ck-g', to: 'sum' },
    { from: 'n', to: 'sl-f' }, { from: 'sl-f', to: 'sl-g' }, { from: 'sl-e', to: 'sl-g', port: 'gain' }, { from: 'sl-g', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e1', to: 'kn-g', port: 'gain' }, { from: 'kn-e2', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'n', to: 'kc-f' }, { from: 'kc-f', to: 'kc-g' }, { from: 'kc-e', to: 'kc-g', port: 'gain' }, { from: 'kc-g', to: 'sum' },
    { from: 'n3', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'sum' },
    { from: 'tone', to: 't>la-f' }, { from: 't>la-f', to: 'la-f', port: 'freq' }, { from: 'tone', to: 't>st' }, { from: 't>st', to: 'st', port: 'rate' }, { from: 'tone', to: 't>ck-f' }, { from: 't>ck-f', to: 'ck-f', port: 'freq' }, { from: 'tone', to: 't>kn-f' }, { from: 't>kn-f', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't>lb-f' }, { from: 't>lb-f', to: 'lb-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>ck-f' }, { from: 'd1>ck-f', to: 'ck-f', port: 'freq' }, { from: 'd1', to: 'd1>kc-f' }, { from: 'd1>kc-f', to: 'kc-f', port: 'freq' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — CRATE SHUTS': { group: 'STATIONS', project: 'dino', name: 'The lid of a wooden crate falls shut (0.20 s)', kind: 'perc', dur: 0.65, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'st', type: 'noise', name: 'stick and slip', freq: 67, steps: 1, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'ck-f', type: 'filter', name: 'its rope hinge', ftype: 'bandpass', freq: 600, Q: 2.2 },
    { id: 'ck-g', type: 'gain', name: 'its rope hinge', gain: 0 },
    { id: 'ck-e', type: 'env', name: 'its rope hinge', peak: 1.1, attack: 0.05, decay: 0.12, sustain: 0, attackCurve: 'lin', floor: 0.11 },
    { id: 'sl-f', type: 'filter', name: 'it comes over', ftype: 'bandpass', freq: 1200, Q: 0.6 },
    { id: 'sl-g', type: 'gain', name: 'it comes over', gain: 0 },
    { id: 'sl-e', type: 'env', name: 'it comes over', peak: 0.25, attack: 0.12, decay: 0.08, sustain: 0, floor: 0.013 },
    { id: 'cr-f', type: 'filter', name: 'it claps to', ftype: 'bandpass', freq: 1050, Q: 0.5 },
    { id: 'cr-g', type: 'gain', name: 'it claps to', gain: 0 },
    { id: 'cr-e', type: 'env', name: 'it claps to', peak: 1.6, attack: 0, decay: 0.05, sustain: 0, delay: 0.2 },
    { id: 'kn-f', type: 'filter', name: 'the lid', ftype: 'bandpass', freq: 470, Q: 0.9 },
    { id: 'kn-g', type: 'gain', name: 'the lid', gain: 0 },
    { id: 'kn-e1', type: 'env', name: 'the lid', peak: 1.8, attack: 0, decay: 0.11, sustain: 0, delay: 0.2 },
    { id: 'kn-e2', type: 'env', name: 'the lid', peak: 0.7, attack: 0, decay: 0.08, sustain: 0, delay: 0.275 },
    { id: 'bo-f', type: 'filter', name: 'the full box under it', ftype: 'bandpass', freq: 235, Q: 1.2 },
    { id: 'bo-g', type: 'gain', name: 'the full box under it', gain: 0 },
    { id: 'bo-e', type: 'env', name: 'the full box under it', peak: 3, attack: 0, decay: 0.2, sustain: 0, delay: 0.2 },
    { id: 'th-f', type: 'filter', name: 'the ground', ftype: 'lowpass', freq: 130, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'the ground', gain: 0 },
    { id: 'th-e', type: 'env', name: 'the ground', peak: 1.7, attack: 0, decay: 0.2, sustain: 0, delay: 0.2 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>cr-f', type: 'math', name: 'tone moves it', mul: 260 },
    { id: 't>kn-f', type: 'math', name: 'tone moves it', mul: 90 },
    { id: 't>bo-f', type: 'math', name: 'tone moves it', mul: 34 },
    { id: 't>st', type: 'math', name: 'tone moves it', mul: 0.2 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>kn-f', type: 'math', name: 'the throw moves it', mul: 60 },
    { id: 'd1>n3', type: 'math', name: 'the throw moves it', mul: 0.15 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 5500, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.07 },
    { id: 'out', type: 'out', name: 'output', gain: 0.42 },
  ], cables: [
    { from: 'st', to: 'ck-f' }, { from: 'ck-f', to: 'ck-g' }, { from: 'ck-e', to: 'ck-g', port: 'gain' }, { from: 'ck-g', to: 'sum' },
    { from: 'n', to: 'sl-f' }, { from: 'sl-f', to: 'sl-g' }, { from: 'sl-e', to: 'sl-g', port: 'gain' }, { from: 'sl-g', to: 'sum' },
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e1', to: 'kn-g', port: 'gain' }, { from: 'kn-e2', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'n3', to: 'bo-f' }, { from: 'bo-f', to: 'bo-g' }, { from: 'bo-e', to: 'bo-g', port: 'gain' }, { from: 'bo-g', to: 'sum' },
    { from: 'n2', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'sum' },
    { from: 'tone', to: 't>cr-f' }, { from: 't>cr-f', to: 'cr-f', port: 'freq' }, { from: 'tone', to: 't>kn-f' }, { from: 't>kn-f', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't>bo-f' }, { from: 't>bo-f', to: 'bo-f', port: 'freq' }, { from: 'tone', to: 't>st' }, { from: 't>st', to: 'st', port: 'rate' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>kn-f' }, { from: 'd1>kn-f', to: 'kn-f', port: 'freq' }, { from: 'd1', to: 'd1>n3' }, { from: 'd1>n3', to: 'n3', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — BAR DONE': { group: 'STATIONS', project: 'dino', name: 'A new bar drawn out and dropped on the pile (metal on metal)', kind: 'perc', dur: 1.1, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'cr-f', type: 'filter', name: 'the clank', ftype: 'bandpass', freq: 2300, Q: 0.5 },
    { id: 'cr-g', type: 'gain', name: 'the clank', gain: 0 },
    { id: 'cr-e1', type: 'env', name: 'the clank', peak: 1.6, attack: 0, decay: 0.03, sustain: 0 },
    { id: 'cr-e2', type: 'env', name: 'the clank', peak: 0.8, attack: 0, decay: 0.026, sustain: 0, delay: 0.12 },
    { id: 'cr-e3', type: 'env', name: 'the clank', peak: 0.4, attack: 0, decay: 0.02, sustain: 0, delay: 0.2 },
    { id: 'kn-f', type: 'filter', name: 'the weight of it', ftype: 'bandpass', freq: 520, Q: 0.8 },
    { id: 'kn-g', type: 'gain', name: 'the weight of it', gain: 0 },
    { id: 'kn-e1', type: 'env', name: 'the weight of it', peak: 2.2, attack: 0, decay: 0.1, sustain: 0 },
    { id: 'kn-e2', type: 'env', name: 'the weight of it', peak: 0.9, attack: 0, decay: 0.08, sustain: 0, delay: 0.12 },
    { id: 'th-f', type: 'filter', name: 'the pile takes it', ftype: 'lowpass', freq: 170, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'the pile takes it', gain: 0 },
    { id: 'th-e', type: 'env', name: 'the pile takes it', peak: 2.2, attack: 0, decay: 0.18, sustain: 0 },
    { id: 'm1-f', type: 'filter', name: 'iron, for a moment', ftype: 'bandpass', freq: 742, Q: 11 },
    { id: 'm1-g', type: 'gain', name: 'iron, for a moment', gain: 0 },
    { id: 'm1-e1', type: 'env', name: 'iron, for a moment', peak: 2.4, attack: 0, decay: 0.6, sustain: 0 },
    { id: 'm1-e2', type: 'env', name: 'iron, for a moment', peak: 1.08, attack: 0, decay: 0.48, sustain: 0, delay: 0.12 },
    { id: 'm2-f', type: 'filter', name: 'iron, for a moment', ftype: 'bandpass', freq: 1185, Q: 11 },
    { id: 'm2-g', type: 'gain', name: 'iron, for a moment', gain: 0 },
    { id: 'm2-e1', type: 'env', name: 'iron, for a moment', peak: 2.2, attack: 0, decay: 0.48, sustain: 0 },
    { id: 'm2-e2', type: 'env', name: 'iron, for a moment', peak: 0.99, attack: 0, decay: 0.384, sustain: 0, delay: 0.12 },
    { id: 'm3-f', type: 'filter', name: 'iron, for a moment', ftype: 'bandpass', freq: 1937, Q: 11 },
    { id: 'm3-g', type: 'gain', name: 'iron, for a moment', gain: 0 },
    { id: 'm3-e1', type: 'env', name: 'iron, for a moment', peak: 2, attack: 0, decay: 0.34, sustain: 0 },
    { id: 'm3-e2', type: 'env', name: 'iron, for a moment', peak: 0.9, attack: 0, decay: 0.272, sustain: 0, delay: 0.12 },
    { id: 'm4-f', type: 'filter', name: 'iron, for a moment', ftype: 'bandpass', freq: 3071, Q: 11 },
    { id: 'm4-g', type: 'gain', name: 'iron, for a moment', gain: 0 },
    { id: 'm4-e1', type: 'env', name: 'iron, for a moment', peak: 1.6, attack: 0, decay: 0.2, sustain: 0 },
    { id: 'm4-e2', type: 'env', name: 'iron, for a moment', peak: 0.72, attack: 0, decay: 0.16, sustain: 0, delay: 0.12 },
    { id: 'hi-f', type: 'filter', name: 'still hot', ftype: 'bandpass', freq: 4600, Q: 0.6 },
    { id: 'hi-g', type: 'gain', name: 'still hot', gain: 0 },
    { id: 'hi-e', type: 'env', name: 'still hot', peak: 0.3, attack: 0.06, decay: 0.75, sustain: 0, floor: 0.006, delay: 0.05 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>cr-f', type: 'math', name: 'tone moves it', mul: 400 },
    { id: 't>m1-f', type: 'math', name: 'tone moves it', mul: 50 },
    { id: 't>m2-f', type: 'math', name: 'tone moves it', mul: -80 },
    { id: 't>m3-f', type: 'math', name: 'tone moves it', mul: 130 },
    { id: 't>m4-f', type: 'math', name: 'tone moves it', mul: -200 },
    { id: 't>kn-f', type: 'math', name: 'tone moves it', mul: 90 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>m1-f', type: 'math', name: 'the throw moves it', mul: 35 },
    { id: 'd1>m2-f', type: 'math', name: 'the throw moves it', mul: 60 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 8000, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.09 },
    { id: 'out', type: 'out', name: 'output', gain: 0.3 },
  ], cables: [
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e1', to: 'cr-g', port: 'gain' }, { from: 'cr-e2', to: 'cr-g', port: 'gain' }, { from: 'cr-e3', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e1', to: 'kn-g', port: 'gain' }, { from: 'kn-e2', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'n3', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'sum' },
    { from: 'n', to: 'm1-f' }, { from: 'm1-f', to: 'm1-g' }, { from: 'm1-e1', to: 'm1-g', port: 'gain' }, { from: 'm1-e2', to: 'm1-g', port: 'gain' }, { from: 'm1-g', to: 'sum' },
    { from: 'n', to: 'm2-f' }, { from: 'm2-f', to: 'm2-g' }, { from: 'm2-e1', to: 'm2-g', port: 'gain' }, { from: 'm2-e2', to: 'm2-g', port: 'gain' }, { from: 'm2-g', to: 'sum' },
    { from: 'n', to: 'm3-f' }, { from: 'm3-f', to: 'm3-g' }, { from: 'm3-e1', to: 'm3-g', port: 'gain' }, { from: 'm3-e2', to: 'm3-g', port: 'gain' }, { from: 'm3-g', to: 'sum' },
    { from: 'n', to: 'm4-f' }, { from: 'm4-f', to: 'm4-g' }, { from: 'm4-e1', to: 'm4-g', port: 'gain' }, { from: 'm4-e2', to: 'm4-g', port: 'gain' }, { from: 'm4-g', to: 'sum' },
    { from: 'n2', to: 'hi-f' }, { from: 'hi-f', to: 'hi-g' }, { from: 'hi-e', to: 'hi-g', port: 'gain' }, { from: 'hi-g', to: 'sum' },
    { from: 'tone', to: 't>cr-f' }, { from: 't>cr-f', to: 'cr-f', port: 'freq' }, { from: 'tone', to: 't>m1-f' }, { from: 't>m1-f', to: 'm1-f', port: 'freq' }, { from: 'tone', to: 't>m2-f' }, { from: 't>m2-f', to: 'm2-f', port: 'freq' }, { from: 'tone', to: 't>m3-f' }, { from: 't>m3-f', to: 'm3-f', port: 'freq' }, { from: 'tone', to: 't>m4-f' }, { from: 't>m4-f', to: 'm4-f', port: 'freq' }, { from: 'tone', to: 't>kn-f' }, { from: 't>kn-f', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'd1', to: 'd1>m1-f' }, { from: 'd1>m1-f', to: 'm1-f', port: 'freq' }, { from: 'd1', to: 'd1>m2-f' }, { from: 'd1>m2-f', to: 'm2-f', port: 'freq' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — SMELTER BURNS': { group: 'STATIONS', project: 'dino', name: 'The smelter burning (goes on until let go)', kind: 'engine', dur: 20, nodes: [
    { id: 'n1', type: 'noise', name: 'roll one', freq: 200, steps: 256, loopLen: 11.3, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'roll two', freq: 200, steps: 256, loopLen: 7.9, rate: 1, level: 1 },
    { id: 'd1', type: 'osc', name: 'drift one', wave: 'sine', freq: 0.071, level: 0.03 },
    { id: 'd2', type: 'osc', name: 'drift two', wave: 'sine', freq: 0.053, level: 0.04 },
    { id: 'w1', type: 'noise', name: 'the fire breathes', freq: 600, steps: 256, loopLen: 1, rate: 0.0000146, level: 0.4 },
    { id: 'w2', type: 'noise', name: 'and flickers', freq: 600, steps: 256, loopLen: 1, rate: 0.000152, level: 0.5 },
    { id: 'w3', type: 'noise', name: 'and flickers', freq: 600, steps: 256, loopLen: 1, rate: 0.000248, level: 0.45 },
    { id: 'ro-f', type: 'filter', name: 'the roar in its throat', ftype: 'lowpass', freq: 210, Q: 0.8 },
    { id: 'ro-g', type: 'gain', name: 'the roar in its throat, how much', gain: 1.9 },
    { id: 'ro-m1', type: 'math', name: 'moves it', mul: 0.9 },
    { id: 'ro-m2', type: 'math', name: 'moves it', mul: 60 },
    { id: 'ro-a', type: 'gain', name: 'the roar in its throat', gain: 0.75 },
    { id: 'li-f', type: 'filter', name: 'flames licking', ftype: 'bandpass', freq: 520, Q: 0.6 },
    { id: 'li-g', type: 'gain', name: 'flames licking, how much', gain: 0.8 },
    { id: 'li-m1', type: 'math', name: 'moves it', mul: 130 },
    { id: 'li-a', type: 'gain', name: 'flames licking', gain: 0.55 },
    { id: 'li-b', type: 'gain', name: 'flames licking', gain: 0.6 },
    { id: 'hi-f', type: 'filter', name: 'hot air', ftype: 'bandpass', freq: 3000, Q: 0.4 },
    { id: 'hi-g', type: 'gain', name: 'hot air, how much', gain: 0.09 },
    { id: 'hi-a', type: 'gain', name: 'hot air', gain: 0.7 },
    { id: 'c1-f', type: 'filter', name: 'crackle', ftype: 'bandpass', freq: 3100, Q: 0.7 },
    { id: 'c1-p', type: 'noise', name: 'each its own brightness', freq: 600, steps: 256, loopLen: 1, rate: 0.00162, level: 1900 },
    { id: 'c1-s', type: 'osc', name: 'struck and dying away', wave: 'custom', harm: { real: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], imag: [0, 0.9963, 0.4926, 0.3223, 0.2353, 0.1819, 0.1452, 0.1181, 0.0972, 0.0805, 0.0667, 0.0551, 0.0453, 0.0368, 0.0295, 0.0232, 0.0178, 0.013, 0.009, 0.0055, 0.0025] }, freq: 41, freqMod: 41, level: 0.5 },
    { id: 'c1-w', type: 'noise', name: 'never evenly', freq: 600, steps: 256, loopLen: 1, rate: 0.000709, level: 0.6 },
    { id: 'c1-g1', type: 'gain', name: 'crackle', gain: 0.5 },
    { id: 'c1-g2', type: 'gain', name: 'crackle', gain: 0.5 },
    { id: 'c1-g3', type: 'gain', name: 'crackle', gain: 0.5 },
    { id: 'c1-g4', type: 'gain', name: 'crackle', gain: 0.5 },
    { id: 'c1-r1', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.00112, level: 1.6 },
    { id: 'c1-a1', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'c1-r2', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000914, level: 1.6 },
    { id: 'c1-a2', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'c1-r3', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000606, level: 1.6 },
    { id: 'c1-a3', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'c1-l', type: 'gain', name: 'crackle, how much', gain: 1.5 },
    { id: 'c2-f', type: 'filter', name: 'crackle', ftype: 'bandpass', freq: 2000, Q: 0.7 },
    { id: 'c2-p', type: 'noise', name: 'each its own brightness', freq: 600, steps: 256, loopLen: 1, rate: 0.000673, level: 1000 },
    { id: 'c2-s', type: 'osc', name: 'struck and dying away', wave: 'custom', harm: { real: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], imag: [0, 0.9963, 0.4926, 0.3223, 0.2353, 0.1819, 0.1452, 0.1181, 0.0972, 0.0805, 0.0667, 0.0551, 0.0453, 0.0368, 0.0295, 0.0232, 0.0178, 0.013, 0.009, 0.0055, 0.0025] }, freq: 17, freqMod: 17, level: 0.5 },
    { id: 'c2-w', type: 'noise', name: 'never evenly', freq: 600, steps: 256, loopLen: 1, rate: 0.000294, level: 0.6 },
    { id: 'c2-g1', type: 'gain', name: 'crackle', gain: 0.5 },
    { id: 'c2-g2', type: 'gain', name: 'crackle', gain: 0.5 },
    { id: 'c2-g3', type: 'gain', name: 'crackle', gain: 0.5 },
    { id: 'c2-g4', type: 'gain', name: 'crackle', gain: 0.5 },
    { id: 'c2-g5', type: 'gain', name: 'crackle', gain: 0.5 },
    { id: 'c2-r1', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000464, level: 1.6 },
    { id: 'c2-a1', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'c2-r2', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000379, level: 1.6 },
    { id: 'c2-a2', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'c2-r3', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000251, level: 1.6 },
    { id: 'c2-a3', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'c2-l', type: 'gain', name: 'crackle, how much', gain: 1.6 },
    { id: 'po-f', type: 'filter', name: 'a log pops', ftype: 'bandpass', freq: 850, Q: 0.8 },
    { id: 'po-p', type: 'noise', name: 'each its own brightness', freq: 600, steps: 256, loopLen: 1, rate: 0.00021, level: 330 },
    { id: 'po-s', type: 'osc', name: 'struck and dying away', wave: 'custom', harm: { real: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], imag: [0, 0.9963, 0.4926, 0.3223, 0.2353, 0.1819, 0.1452, 0.1181, 0.0972, 0.0805, 0.0667, 0.0551, 0.0453, 0.0368, 0.0295, 0.0232, 0.0178, 0.013, 0.009, 0.0055, 0.0025] }, freq: 5.3, freqMod: 5.3, level: 0.5 },
    { id: 'po-w', type: 'noise', name: 'never evenly', freq: 600, steps: 256, loopLen: 1, rate: 0.0000916, level: 0.6 },
    { id: 'po-g1', type: 'gain', name: 'a log pops', gain: 0.5 },
    { id: 'po-g2', type: 'gain', name: 'a log pops', gain: 0.5 },
    { id: 'po-g3', type: 'gain', name: 'a log pops', gain: 0.5 },
    { id: 'po-g4', type: 'gain', name: 'a log pops', gain: 0.5 },
    { id: 'po-g5', type: 'gain', name: 'a log pops', gain: 0.5 },
    { id: 'po-g6', type: 'gain', name: 'a log pops', gain: 0.5 },
    { id: 'po-g7', type: 'gain', name: 'a log pops', gain: 0.5 },
    { id: 'po-r1', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000145, level: 1.6 },
    { id: 'po-a1', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'po-r2', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000118, level: 1.6 },
    { id: 'po-a2', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'po-r3', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.0000784, level: 1.6 },
    { id: 'po-a3', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'po-l', type: 'gain', name: 'a log pops, how much', gain: 1.9 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 9000, Q: 0.3 },
    { id: 'air', type: 'send', name: 'air', gain: 0.02 },
    { id: 'out', type: 'out', name: 'output', gain: 0.19 },
  ], cables: [
    { from: 'd1', to: 'n1', port: 'rate' }, { from: 'd2', to: 'n2', port: 'rate' },
    { from: 'n1', to: 'ro-f' }, { from: 'ro-f', to: 'ro-g' }, { from: 'w1', to: 'ro-m1' }, { from: 'ro-m1', to: 'ro-g', port: 'gain' }, { from: 'w1', to: 'ro-m2' }, { from: 'ro-m2', to: 'ro-f', port: 'freq' }, { from: 'ro-g', to: 'ro-a' }, { from: 'w2', to: 'ro-a', port: 'gain' }, { from: 'ro-a', to: 'sum' },
    { from: 'n2', to: 'li-f' }, { from: 'li-f', to: 'li-g' }, { from: 'w1', to: 'li-m1' }, { from: 'li-m1', to: 'li-f', port: 'freq' }, { from: 'li-g', to: 'li-a' }, { from: 'w2', to: 'li-a', port: 'gain' }, { from: 'li-a', to: 'li-b' }, { from: 'w3', to: 'li-b', port: 'gain' }, { from: 'li-b', to: 'sum' },
    { from: 'n1', to: 'hi-f' }, { from: 'hi-f', to: 'hi-g' }, { from: 'hi-g', to: 'hi-a' }, { from: 'w3', to: 'hi-a', port: 'gain' }, { from: 'hi-a', to: 'sum' },
    { from: 'n2', to: 'c1-f' }, { from: 'c1-p', to: 'c1-f', port: 'freq' }, { from: 'c1-w', to: 'c1-s', port: 'freq' }, { from: 'c1-f', to: 'c1-g1' }, { from: 'c1-s', to: 'c1-g1', port: 'gain' }, { from: 'c1-g1', to: 'c1-g2' }, { from: 'c1-s', to: 'c1-g2', port: 'gain' }, { from: 'c1-g2', to: 'c1-g3' }, { from: 'c1-s', to: 'c1-g3', port: 'gain' }, { from: 'c1-g3', to: 'c1-g4' }, { from: 'c1-s', to: 'c1-g4', port: 'gain' }, { from: 'c1-g4', to: 'c1-a1' }, { from: 'c1-r1', to: 'c1-a1', port: 'gain' }, { from: 'c1-a1', to: 'c1-a2' }, { from: 'c1-r2', to: 'c1-a2', port: 'gain' }, { from: 'c1-a2', to: 'c1-a3' }, { from: 'c1-r3', to: 'c1-a3', port: 'gain' }, { from: 'c1-a3', to: 'c1-l' }, { from: 'c1-l', to: 'sum' },
    { from: 'n1', to: 'c2-f' }, { from: 'c2-p', to: 'c2-f', port: 'freq' }, { from: 'c2-w', to: 'c2-s', port: 'freq' }, { from: 'c2-f', to: 'c2-g1' }, { from: 'c2-s', to: 'c2-g1', port: 'gain' }, { from: 'c2-g1', to: 'c2-g2' }, { from: 'c2-s', to: 'c2-g2', port: 'gain' }, { from: 'c2-g2', to: 'c2-g3' }, { from: 'c2-s', to: 'c2-g3', port: 'gain' }, { from: 'c2-g3', to: 'c2-g4' }, { from: 'c2-s', to: 'c2-g4', port: 'gain' }, { from: 'c2-g4', to: 'c2-g5' }, { from: 'c2-s', to: 'c2-g5', port: 'gain' }, { from: 'c2-g5', to: 'c2-a1' }, { from: 'c2-r1', to: 'c2-a1', port: 'gain' }, { from: 'c2-a1', to: 'c2-a2' }, { from: 'c2-r2', to: 'c2-a2', port: 'gain' }, { from: 'c2-a2', to: 'c2-a3' }, { from: 'c2-r3', to: 'c2-a3', port: 'gain' }, { from: 'c2-a3', to: 'c2-l' }, { from: 'c2-l', to: 'sum' },
    { from: 'n1', to: 'po-f' }, { from: 'po-p', to: 'po-f', port: 'freq' }, { from: 'po-w', to: 'po-s', port: 'freq' }, { from: 'po-f', to: 'po-g1' }, { from: 'po-s', to: 'po-g1', port: 'gain' }, { from: 'po-g1', to: 'po-g2' }, { from: 'po-s', to: 'po-g2', port: 'gain' }, { from: 'po-g2', to: 'po-g3' }, { from: 'po-s', to: 'po-g3', port: 'gain' }, { from: 'po-g3', to: 'po-g4' }, { from: 'po-s', to: 'po-g4', port: 'gain' }, { from: 'po-g4', to: 'po-g5' }, { from: 'po-s', to: 'po-g5', port: 'gain' }, { from: 'po-g5', to: 'po-g6' }, { from: 'po-s', to: 'po-g6', port: 'gain' }, { from: 'po-g6', to: 'po-g7' }, { from: 'po-s', to: 'po-g7', port: 'gain' }, { from: 'po-g7', to: 'po-a1' }, { from: 'po-r1', to: 'po-a1', port: 'gain' }, { from: 'po-a1', to: 'po-a2' }, { from: 'po-r2', to: 'po-a2', port: 'gain' }, { from: 'po-a2', to: 'po-a3' }, { from: 'po-r3', to: 'po-a3', port: 'gain' }, { from: 'po-a3', to: 'po-l' }, { from: 'po-l', to: 'sum' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — FABRICATOR PRINTS': { group: 'STATIONS', project: 'dino', name: 'The fabricator at work (goes on until let go)', kind: 'engine', dur: 20, nodes: [
    { id: 'n1', type: 'noise', name: 'roll one', freq: 200, steps: 256, loopLen: 11.3, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'roll two', freq: 200, steps: 256, loopLen: 7.9, rate: 1, level: 1 },
    { id: 'd1', type: 'osc', name: 'drift one', wave: 'sine', freq: 0.071, level: 0.03 },
    { id: 'd2', type: 'osc', name: 'drift two', wave: 'sine', freq: 0.053, level: 0.04 },
    { id: 'mv', type: 'noise', name: 'the head goes to and fro, line by line', freq: 19, steps: 1, loopLen: 1, rate: 0.115, level: 1 },
    { id: 'm2', type: 'noise', name: 'and across', freq: 31, steps: 1, loopLen: 0.7, rate: 0.047, level: 1 },
    { id: 'w1', type: 'noise', name: 'a little more, a little less', freq: 600, steps: 256, loopLen: 1, rate: 0.0000188, level: 0.25 },
    { id: 'mv-l', type: 'filter', name: 'it takes a moment', ftype: 'lowpass', freq: 9, Q: 0 },
    { id: 'm2-l', type: 'filter', name: 'it takes a moment', ftype: 'lowpass', freq: 9, Q: 0 },
    { id: 'mo-f', type: 'filter', name: 'its small motors', ftype: 'bandpass', freq: 430, Q: 5 },
    { id: 'mo-g', type: 'gain', name: 'its small motors, how much', gain: 1.9 },
    { id: 'mo-m1', type: 'math', name: 'moves it', mul: 150 },
    { id: 'mo-m2', type: 'math', name: 'moves it', mul: 1 },
    { id: 'm3-f', type: 'filter', name: 'its small motors', ftype: 'bandpass', freq: 265, Q: 5 },
    { id: 'm3-g', type: 'gain', name: 'its small motors, how much', gain: 1.5 },
    { id: 'm3-m1', type: 'math', name: 'moves it', mul: 70 },
    { id: 'hu', type: 'osc', name: 'their hum', wave: 'triangle', freq: 215, freqMod: 75, level: 0.075 },
    { id: 'hf', type: 'filter', name: 'behind its glass', ftype: 'lowpass', freq: 700, Q: 0.2 },
    { id: 'zz', type: 'noise', name: 'light laid on', freq: 600, steps: 256, loopLen: 1, rate: 0.000123, level: 0.5 },
    { id: 'zi-f', type: 'filter', name: 'light laid on, line by line', ftype: 'bandpass', freq: 3000, Q: 1 },
    { id: 'zi-g', type: 'gain', name: 'light laid on, line by line, how much', gain: 0.8 },
    { id: 'zi-m1', type: 'math', name: 'moves it', mul: 900 },
    { id: 'zi-a', type: 'gain', name: 'light laid on, line by line', gain: 0.55 },
    { id: 'fa-f', type: 'filter', name: 'its fan', ftype: 'bandpass', freq: 420, Q: 0.5 },
    { id: 'fa-g', type: 'gain', name: 'its fan, how much', gain: 0.75 },
    { id: 'ti-f', type: 'filter', name: 'ticks as it turns', ftype: 'bandpass', freq: 2100, Q: 1 },
    { id: 'ti-p', type: 'noise', name: 'each its own brightness', freq: 600, steps: 256, loopLen: 1, rate: 0.000241, level: 500 },
    { id: 'ti-s', type: 'osc', name: 'struck and dying away', wave: 'custom', harm: { real: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], imag: [0, 0.9963, 0.4926, 0.3223, 0.2353, 0.1819, 0.1452, 0.1181, 0.0972, 0.0805, 0.0667, 0.0551, 0.0453, 0.0368, 0.0295, 0.0232, 0.0178, 0.013, 0.009, 0.0055, 0.0025] }, freq: 6.1, freqMod: 6.1, level: 0.5 },
    { id: 'ti-w', type: 'noise', name: 'never evenly', freq: 600, steps: 256, loopLen: 1, rate: 0.000105, level: 0.45 },
    { id: 'ti-g1', type: 'gain', name: 'ticks as it turns', gain: 0.5 },
    { id: 'ti-g2', type: 'gain', name: 'ticks as it turns', gain: 0.5 },
    { id: 'ti-g3', type: 'gain', name: 'ticks as it turns', gain: 0.5 },
    { id: 'ti-g4', type: 'gain', name: 'ticks as it turns', gain: 0.5 },
    { id: 'ti-g5', type: 'gain', name: 'ticks as it turns', gain: 0.5 },
    { id: 'ti-g6', type: 'gain', name: 'ticks as it turns', gain: 0.5 },
    { id: 'ti-g7', type: 'gain', name: 'ticks as it turns', gain: 0.5 },
    { id: 'ti-r1', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000166, level: 1.6 },
    { id: 'ti-a1', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'ti-r2', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000136, level: 1.6 },
    { id: 'ti-a2', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'ti-l', type: 'gain', name: 'ticks as it turns, how much', gain: 2.4 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7000, Q: 0.3 },
    { id: 'air', type: 'send', name: 'air', gain: 0.03 },
    { id: 'out', type: 'out', name: 'output', gain: 0.1 },
  ], cables: [
    { from: 'd1', to: 'n1', port: 'rate' }, { from: 'd2', to: 'n2', port: 'rate' },
    { from: 'mv', to: 'mv-l' },
    { from: 'm2', to: 'm2-l' },
    { from: 'n1', to: 'mo-f' }, { from: 'mo-f', to: 'mo-g' }, { from: 'mv-l', to: 'mo-m1' }, { from: 'mo-m1', to: 'mo-f', port: 'freq' }, { from: 'w1', to: 'mo-m2' }, { from: 'mo-m2', to: 'mo-g', port: 'gain' }, { from: 'mo-g', to: 'sum' },
    { from: 'n2', to: 'm3-f' }, { from: 'm3-f', to: 'm3-g' }, { from: 'm2-l', to: 'm3-m1' }, { from: 'm3-m1', to: 'm3-f', port: 'freq' }, { from: 'm3-g', to: 'sum' },
    { from: 'mv-l', to: 'hu', port: 'freq' }, { from: 'hu', to: 'hf' }, { from: 'hf', to: 'sum' },
    { from: 'n2', to: 'zi-f' }, { from: 'zi-f', to: 'zi-g' }, { from: 'mv-l', to: 'zi-m1' }, { from: 'zi-m1', to: 'zi-f', port: 'freq' }, { from: 'zi-g', to: 'zi-a' }, { from: 'zz', to: 'zi-a', port: 'gain' }, { from: 'zi-a', to: 'sum' },
    { from: 'n1', to: 'fa-f' }, { from: 'fa-f', to: 'fa-g' }, { from: 'fa-g', to: 'sum' },
    { from: 'n1', to: 'ti-f' }, { from: 'ti-p', to: 'ti-f', port: 'freq' }, { from: 'ti-w', to: 'ti-s', port: 'freq' }, { from: 'ti-f', to: 'ti-g1' }, { from: 'ti-s', to: 'ti-g1', port: 'gain' }, { from: 'ti-g1', to: 'ti-g2' }, { from: 'ti-s', to: 'ti-g2', port: 'gain' }, { from: 'ti-g2', to: 'ti-g3' }, { from: 'ti-s', to: 'ti-g3', port: 'gain' }, { from: 'ti-g3', to: 'ti-g4' }, { from: 'ti-s', to: 'ti-g4', port: 'gain' }, { from: 'ti-g4', to: 'ti-g5' }, { from: 'ti-s', to: 'ti-g5', port: 'gain' }, { from: 'ti-g5', to: 'ti-g6' }, { from: 'ti-s', to: 'ti-g6', port: 'gain' }, { from: 'ti-g6', to: 'ti-g7' }, { from: 'ti-s', to: 'ti-g7', port: 'gain' }, { from: 'ti-g7', to: 'ti-a1' }, { from: 'ti-r1', to: 'ti-a1', port: 'gain' }, { from: 'ti-a1', to: 'ti-a2' }, { from: 'ti-r2', to: 'ti-a2', port: 'gain' }, { from: 'ti-a2', to: 'ti-l' }, { from: 'ti-l', to: 'sum' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — THING PRINTED': { group: 'STATIONS', project: 'dino', name: 'The fabricator stops and gives you what it made', kind: 'perc', dur: 1.5, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 0.7, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'mo-o', type: 'osc', name: 'the motor runs down', wave: 'triangle', freq: 236, freqMod: 1, level: 1 },
    { id: 'mo-g', type: 'gain', name: 'the motor runs down', gain: 0 },
    { id: 'mo-e', type: 'env', name: 'the motor runs down', peak: 0.16, attack: 0.01, decay: 0.34, sustain: 0, attackCurve: 'lin', floor: 0.0048 },
    { id: 'mo-b', type: 'env', name: 'the motor runs down bends', peak: -150, attack: 0.34, decay: 0.02, sustain: 0, attackCurve: 'lin' },
    { id: 'fa-f', type: 'filter', name: 'its fan runs down', ftype: 'bandpass', freq: 900, Q: 0.6, freqEnd: 260, glide: 0.5 },
    { id: 'fa-g', type: 'gain', name: 'its fan runs down', gain: 0 },
    { id: 'fa-e', type: 'env', name: 'its fan runs down', peak: 0.5, attack: 0.01, decay: 0.5, sustain: 0, attackCurve: 'lin', floor: 0.01 },
    { id: 'ck-f', type: 'filter', name: 'a catch lets go', ftype: 'bandpass', freq: 1900, Q: 0.8 },
    { id: 'ck-g', type: 'gain', name: 'a catch lets go', gain: 0 },
    { id: 'ck-e', type: 'env', name: 'a catch lets go', peak: 1.3, attack: 0.001, decay: 0.03, sustain: 0, delay: 0.4 },
    { id: 'ct-f', type: 'filter', name: 'a catch lets go', ftype: 'lowpass', freq: 330, Q: 0.8 },
    { id: 'ct-g', type: 'gain', name: 'a catch lets go', gain: 0 },
    { id: 'ct-e', type: 'env', name: 'a catch lets go', peak: 1.5, attack: 0.001, decay: 0.07, sustain: 0, delay: 0.4 },
    { id: 'sl-f', type: 'filter', name: 'the tray comes out', ftype: 'bandpass', freq: 1500, Q: 0.8, freqEnd: 2500, glide: 0.9 },
    { id: 'sl-g', type: 'gain', name: 'the tray comes out', gain: 0 },
    { id: 'sl-e', type: 'env', name: 'the tray comes out', peak: 0.55, attack: 0.1, decay: 0.26, sustain: 0, attackCurve: 'lin', floor: 0.017, delay: 0.45 },
    { id: 'kn-f', type: 'filter', name: 'and stops', ftype: 'bandpass', freq: 620, Q: 0.8 },
    { id: 'kn-g', type: 'gain', name: 'and stops', gain: 0 },
    { id: 'kn-e', type: 'env', name: 'and stops', peak: 1.2, attack: 0.001, decay: 0.07, sustain: 0, delay: 0.8 },
    { id: 'a-o', type: 'osc', name: 'G: it is done', wave: 'sine', freq: 392, level: 1 },
    { id: 'a-g', type: 'gain', name: 'G: it is done', gain: 0 },
    { id: 'a-e', type: 'env', name: 'G: it is done', peak: 0.08, attack: 0.05, decay: 0.5, sustain: 0, attackCurve: 'lin', floor: 0.00096, delay: 0.78 },
    { id: 'b-o', type: 'osc', name: 'and the C over it', wave: 'sine', freq: 523.25, level: 1 },
    { id: 'b-g', type: 'gain', name: 'and the C over it', gain: 0 },
    { id: 'b-e', type: 'env', name: 'and the C over it', peak: 0.08, attack: 0.06, decay: 0.55, sustain: 0, attackCurve: 'lin', floor: 0.00096, delay: 0.86 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>ck-f', type: 'math', name: 'tone moves it', mul: 300 },
    { id: 't>sl-f', type: 'math', name: 'tone moves it', mul: 220 },
    { id: 't>kn-f', type: 'math', name: 'tone moves it', mul: 90 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.1 },
    { id: 't>n3', type: 'math', name: 'tone moves it', mul: 0.25 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7000, Q: 0.3 },
    { id: 'air', type: 'send', name: 'air', gain: 0.06 },
    { id: 'out', type: 'out', name: 'output', gain: 0.22 },
  ], cables: [
    { from: 'mo-o', to: 'mo-g' }, { from: 'mo-e', to: 'mo-g', port: 'gain' }, { from: 'mo-b', to: 'mo-o', port: 'freq' }, { from: 'mo-g', to: 'sum' },
    { from: 'n2', to: 'fa-f' }, { from: 'fa-f', to: 'fa-g' }, { from: 'fa-e', to: 'fa-g', port: 'gain' }, { from: 'fa-g', to: 'sum' },
    { from: 'n', to: 'ck-f' }, { from: 'ck-f', to: 'ck-g' }, { from: 'ck-e', to: 'ck-g', port: 'gain' }, { from: 'ck-g', to: 'sum' },
    { from: 'n3', to: 'ct-f' }, { from: 'ct-f', to: 'ct-g' }, { from: 'ct-e', to: 'ct-g', port: 'gain' }, { from: 'ct-g', to: 'sum' },
    { from: 'n', to: 'sl-f' }, { from: 'sl-f', to: 'sl-g' }, { from: 'sl-e', to: 'sl-g', port: 'gain' }, { from: 'sl-g', to: 'sum' },
    { from: 'n2', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'sum' },
    { from: 'a-o', to: 'a-g' }, { from: 'a-e', to: 'a-g', port: 'gain' }, { from: 'a-g', to: 'sum' },
    { from: 'b-o', to: 'b-g' }, { from: 'b-e', to: 'b-g', port: 'gain' }, { from: 'b-g', to: 'sum' },
    { from: 'tone', to: 't>ck-f' }, { from: 't>ck-f', to: 'ck-f', port: 'freq' }, { from: 'tone', to: 't>sl-f' }, { from: 't>sl-f', to: 'sl-f', port: 'freq' }, { from: 'tone', to: 't>kn-f' }, { from: 't>kn-f', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n3' }, { from: 't>n3', to: 'n3', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — WEATHER (2026-12-27): what is all round you. The rain on the jungle, the same rain heard from inside under the lab's metal roof, the storm's wind: these
  //  go on until the game lets go of them (no envelope), and the game turns their gain as the weather comes and goes. All of it is noise. WITHOUT A HEARD LOOP: the two long
  //  rolls of THE ISLAND'S AIR (shared with it, so they cost no more), their speed drifting; every gust, and each drop's moment, loudness and brightness, comes from a random
  //  wave that never comes round (the common white roll read thousands of times slower). A drop is noise struck and dying away, never a note.
  //  THUNDER NEAR: the tearing crack of it, the strokes behind that, then the boom rolling off for five seconds. THUNDER FAR: only the roll, seven seconds.
  //  KNOB on the thunders: tone, -0.6 .. 0.6, thrown afresh every play.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — RAIN': { group: 'WEATHER', project: 'dino', name: 'Rain on the jungle\'s leaves (goes on until let go)', kind: 'engine', dur: 20, nodes: [
    { id: 'n1', type: 'noise', name: 'roll one', freq: 200, steps: 256, loopLen: 11.3, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'roll two', freq: 200, steps: 256, loopLen: 7.9, rate: 1, level: 1 },
    { id: 'd1', type: 'osc', name: 'drift one', wave: 'sine', freq: 0.071, level: 0.03 },
    { id: 'd2', type: 'osc', name: 'drift two', wave: 'sine', freq: 0.053, level: 0.04 },
    { id: 'w1', type: 'noise', name: 'gusts', freq: 600, steps: 256, loopLen: 1, rate: 0.00000875, level: 0.3 },
    { id: 'w2', type: 'noise', name: 'slower gusts', freq: 600, steps: 256, loopLen: 1, rate: 0.00000271, level: 0.24 },
    { id: 'gust', type: 'math', name: 'gusts', mul: 1 },
    { id: 'fa-f', type: 'filter', name: 'rain on the whole forest', ftype: 'bandpass', freq: 1500, Q: 0.35 },
    { id: 'fa-g', type: 'gain', name: 'rain on the whole forest, how much', gain: 0.95 },
    { id: 'fa-m1', type: 'math', name: 'moves it', mul: 0.55 },
    { id: 'fa-m2', type: 'math', name: 'moves it', mul: 500 },
    { id: 'hi-f', type: 'filter', name: 'its fine hiss', ftype: 'highpass', freq: 4300, Q: 0.5 },
    { id: 'hi-g', type: 'gain', name: 'its fine hiss, how much', gain: 0.2 },
    { id: 'hi-m1', type: 'math', name: 'moves it', mul: 0.16 },
    { id: 'lo-f', type: 'filter', name: 'the weight of it', ftype: 'lowpass', freq: 300, Q: 0.6 },
    { id: 'lo-g', type: 'gain', name: 'the weight of it, how much', gain: 0.55 },
    { id: 'lo-m1', type: 'math', name: 'moves it', mul: 0.3 },
    { id: 's1', type: 'noise', name: 'patter', freq: 600, steps: 256, loopLen: 1, rate: 0.000562, level: 0.55 },
    { id: 's2', type: 'noise', name: 'patter', freq: 600, steps: 256, loopLen: 1, rate: 0.000854, level: 0.5 },
    { id: 'pa-f', type: 'filter', name: 'leaves close by', ftype: 'bandpass', freq: 2300, Q: 0.6 },
    { id: 'pa-g', type: 'gain', name: 'leaves close by, how much', gain: 0.8 },
    { id: 'pa-m1', type: 'math', name: 'moves it', mul: 0.4 },
    { id: 'pa-a', type: 'gain', name: 'leaves close by', gain: 0.55 },
    { id: 'pa-b', type: 'gain', name: 'leaves close by', gain: 0.6 },
    { id: 'a-f', type: 'filter', name: 'on small leaves', ftype: 'bandpass', freq: 2500, Q: 1 },
    { id: 'a-p', type: 'noise', name: 'each its own brightness', freq: 600, steps: 256, loopLen: 1, rate: 0.00123, level: 1100 },
    { id: 'a-s', type: 'osc', name: 'struck and dying away', wave: 'custom', harm: { real: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], imag: [0, 0.9963, 0.4926, 0.3223, 0.2353, 0.1819, 0.1452, 0.1181, 0.0972, 0.0805, 0.0667, 0.0551, 0.0453, 0.0368, 0.0295, 0.0232, 0.0178, 0.013, 0.009, 0.0055, 0.0025] }, freq: 31, freqMod: 31, level: 0.5 },
    { id: 'a-w', type: 'noise', name: 'never evenly', freq: 600, steps: 256, loopLen: 1, rate: 0.000536, level: 0.45 },
    { id: 'a-g1', type: 'gain', name: 'on small leaves', gain: 0.5 },
    { id: 'a-g2', type: 'gain', name: 'on small leaves', gain: 0.5 },
    { id: 'a-g3', type: 'gain', name: 'on small leaves', gain: 0.5 },
    { id: 'a-g4', type: 'gain', name: 'on small leaves', gain: 0.5 },
    { id: 'a-r1', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000846, level: 1.6 },
    { id: 'a-a1', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'a-r2', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000691, level: 1.6 },
    { id: 'a-a2', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'a-l', type: 'gain', name: 'on small leaves, how much', gain: 2.7 },
    { id: 'b-f', type: 'filter', name: 'on leaves', ftype: 'bandpass', freq: 1350, Q: 1.1 },
    { id: 'b-p', type: 'noise', name: 'each its own brightness', freq: 600, steps: 256, loopLen: 1, rate: 0.000752, level: 550 },
    { id: 'b-s', type: 'osc', name: 'struck and dying away', wave: 'custom', harm: { real: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], imag: [0, 0.9963, 0.4926, 0.3223, 0.2353, 0.1819, 0.1452, 0.1181, 0.0972, 0.0805, 0.0667, 0.0551, 0.0453, 0.0368, 0.0295, 0.0232, 0.0178, 0.013, 0.009, 0.0055, 0.0025] }, freq: 19, freqMod: 19, level: 0.5 },
    { id: 'b-w', type: 'noise', name: 'never evenly', freq: 600, steps: 256, loopLen: 1, rate: 0.000329, level: 0.45 },
    { id: 'b-g1', type: 'gain', name: 'on leaves', gain: 0.5 },
    { id: 'b-g2', type: 'gain', name: 'on leaves', gain: 0.5 },
    { id: 'b-g3', type: 'gain', name: 'on leaves', gain: 0.5 },
    { id: 'b-g4', type: 'gain', name: 'on leaves', gain: 0.5 },
    { id: 'b-g5', type: 'gain', name: 'on leaves', gain: 0.5 },
    { id: 'b-r1', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000519, level: 1.6 },
    { id: 'b-a1', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'b-r2', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000424, level: 1.6 },
    { id: 'b-a2', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'b-l', type: 'gain', name: 'on leaves, how much', gain: 3.2 },
    { id: 'c-f', type: 'filter', name: 'heavy drops on big leaves', ftype: 'bandpass', freq: 620, Q: 1.3 },
    { id: 'c-p', type: 'noise', name: 'each its own brightness', freq: 600, steps: 256, loopLen: 1, rate: 0.000281, level: 230 },
    { id: 'c-s', type: 'osc', name: 'struck and dying away', wave: 'custom', harm: { real: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], imag: [0, 0.9963, 0.4926, 0.3223, 0.2353, 0.1819, 0.1452, 0.1181, 0.0972, 0.0805, 0.0667, 0.0551, 0.0453, 0.0368, 0.0295, 0.0232, 0.0178, 0.013, 0.009, 0.0055, 0.0025] }, freq: 7.1, freqMod: 7.1, level: 0.5 },
    { id: 'c-w', type: 'noise', name: 'never evenly', freq: 600, steps: 256, loopLen: 1, rate: 0.000123, level: 0.45 },
    { id: 'c-g1', type: 'gain', name: 'heavy drops on big leaves', gain: 0.5 },
    { id: 'c-g2', type: 'gain', name: 'heavy drops on big leaves', gain: 0.5 },
    { id: 'c-g3', type: 'gain', name: 'heavy drops on big leaves', gain: 0.5 },
    { id: 'c-g4', type: 'gain', name: 'heavy drops on big leaves', gain: 0.5 },
    { id: 'c-g5', type: 'gain', name: 'heavy drops on big leaves', gain: 0.5 },
    { id: 'c-g6', type: 'gain', name: 'heavy drops on big leaves', gain: 0.5 },
    { id: 'c-r1', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000194, level: 1.6 },
    { id: 'c-a1', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'c-r2', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000158, level: 1.6 },
    { id: 'c-a2', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'c-l', type: 'gain', name: 'heavy drops on big leaves, how much', gain: 4.2 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 9500, Q: 0.3 },
    { id: 'air', type: 'send', name: 'air', gain: 0.01 },
    { id: 'out', type: 'out', name: 'output', gain: 0.09 },
  ], cables: [
    { from: 'd1', to: 'n1', port: 'rate' }, { from: 'd2', to: 'n2', port: 'rate' },
    { from: 'w1', to: 'gust' }, { from: 'w2', to: 'gust' },
    { from: 'n1', to: 'fa-f' }, { from: 'fa-f', to: 'fa-g' }, { from: 'gust', to: 'fa-m1' }, { from: 'fa-m1', to: 'fa-g', port: 'gain' }, { from: 'gust', to: 'fa-m2' }, { from: 'fa-m2', to: 'fa-f', port: 'freq' }, { from: 'fa-g', to: 'sum' },
    { from: 'n2', to: 'hi-f' }, { from: 'hi-f', to: 'hi-g' }, { from: 'gust', to: 'hi-m1' }, { from: 'hi-m1', to: 'hi-g', port: 'gain' }, { from: 'hi-g', to: 'sum' },
    { from: 'n1', to: 'lo-f' }, { from: 'lo-f', to: 'lo-g' }, { from: 'gust', to: 'lo-m1' }, { from: 'lo-m1', to: 'lo-g', port: 'gain' }, { from: 'lo-g', to: 'sum' },
    { from: 'n2', to: 'pa-f' }, { from: 'pa-f', to: 'pa-g' }, { from: 'gust', to: 'pa-m1' }, { from: 'pa-m1', to: 'pa-g', port: 'gain' }, { from: 'pa-g', to: 'pa-a' }, { from: 's1', to: 'pa-a', port: 'gain' }, { from: 'pa-a', to: 'pa-b' }, { from: 's2', to: 'pa-b', port: 'gain' }, { from: 'pa-b', to: 'sum' },
    { from: 'n1', to: 'a-f' }, { from: 'a-p', to: 'a-f', port: 'freq' }, { from: 'a-w', to: 'a-s', port: 'freq' }, { from: 'a-f', to: 'a-g1' }, { from: 'a-s', to: 'a-g1', port: 'gain' }, { from: 'a-g1', to: 'a-g2' }, { from: 'a-s', to: 'a-g2', port: 'gain' }, { from: 'a-g2', to: 'a-g3' }, { from: 'a-s', to: 'a-g3', port: 'gain' }, { from: 'a-g3', to: 'a-g4' }, { from: 'a-s', to: 'a-g4', port: 'gain' }, { from: 'a-g4', to: 'a-a1' }, { from: 'a-r1', to: 'a-a1', port: 'gain' }, { from: 'a-a1', to: 'a-a2' }, { from: 'a-r2', to: 'a-a2', port: 'gain' }, { from: 'a-a2', to: 'a-l' }, { from: 'a-l', to: 'sum' },
    { from: 'n2', to: 'b-f' }, { from: 'b-p', to: 'b-f', port: 'freq' }, { from: 'b-w', to: 'b-s', port: 'freq' }, { from: 'b-f', to: 'b-g1' }, { from: 'b-s', to: 'b-g1', port: 'gain' }, { from: 'b-g1', to: 'b-g2' }, { from: 'b-s', to: 'b-g2', port: 'gain' }, { from: 'b-g2', to: 'b-g3' }, { from: 'b-s', to: 'b-g3', port: 'gain' }, { from: 'b-g3', to: 'b-g4' }, { from: 'b-s', to: 'b-g4', port: 'gain' }, { from: 'b-g4', to: 'b-g5' }, { from: 'b-s', to: 'b-g5', port: 'gain' }, { from: 'b-g5', to: 'b-a1' }, { from: 'b-r1', to: 'b-a1', port: 'gain' }, { from: 'b-a1', to: 'b-a2' }, { from: 'b-r2', to: 'b-a2', port: 'gain' }, { from: 'b-a2', to: 'b-l' }, { from: 'b-l', to: 'sum' },
    { from: 'n1', to: 'c-f' }, { from: 'c-p', to: 'c-f', port: 'freq' }, { from: 'c-w', to: 'c-s', port: 'freq' }, { from: 'c-f', to: 'c-g1' }, { from: 'c-s', to: 'c-g1', port: 'gain' }, { from: 'c-g1', to: 'c-g2' }, { from: 'c-s', to: 'c-g2', port: 'gain' }, { from: 'c-g2', to: 'c-g3' }, { from: 'c-s', to: 'c-g3', port: 'gain' }, { from: 'c-g3', to: 'c-g4' }, { from: 'c-s', to: 'c-g4', port: 'gain' }, { from: 'c-g4', to: 'c-g5' }, { from: 'c-s', to: 'c-g5', port: 'gain' }, { from: 'c-g5', to: 'c-g6' }, { from: 'c-s', to: 'c-g6', port: 'gain' }, { from: 'c-g6', to: 'c-a1' }, { from: 'c-r1', to: 'c-a1', port: 'gain' }, { from: 'c-a1', to: 'c-a2' }, { from: 'c-r2', to: 'c-a2', port: 'gain' }, { from: 'c-a2', to: 'c-l' }, { from: 'c-l', to: 'sum' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — RAIN ON THE ROOF': { group: 'WEATHER', project: 'dino', name: 'Rain drumming on the lab\'s metal roof, heard from inside (goes on until let go)', kind: 'engine', dur: 20, nodes: [
    { id: 'n1', type: 'noise', name: 'roll one', freq: 200, steps: 256, loopLen: 11.3, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'roll two', freq: 200, steps: 256, loopLen: 7.9, rate: 1, level: 1 },
    { id: 'd1', type: 'osc', name: 'drift one', wave: 'sine', freq: 0.071, level: 0.03 },
    { id: 'd2', type: 'osc', name: 'drift two', wave: 'sine', freq: 0.053, level: 0.04 },
    { id: 'w1', type: 'noise', name: 'gusts', freq: 600, steps: 256, loopLen: 1, rate: 0.00000875, level: 0.26 },
    { id: 'w2', type: 'noise', name: 'slower gusts', freq: 600, steps: 256, loopLen: 1, rate: 0.00000271, level: 0.2 },
    { id: 'gust', type: 'math', name: 'gusts', mul: 1 },
    { id: 'sh', type: 'gain', name: 'the sheet it falls on', gain: 1 },
    { id: 's1-f', type: 'filter', name: 'the sheet answers', ftype: 'bandpass', freq: 247, Q: 3 },
    { id: 's1-g', type: 'gain', name: 'the sheet answers', gain: 0.7 },
    { id: 's2-f', type: 'filter', name: 'the sheet answers', ftype: 'bandpass', freq: 512, Q: 3.4 },
    { id: 's2-g', type: 'gain', name: 'the sheet answers', gain: 0.6 },
    { id: 's3-f', type: 'filter', name: 'the sheet answers', ftype: 'bandpass', freq: 933, Q: 3.2 },
    { id: 's3-g', type: 'gain', name: 'the sheet answers', gain: 0.42 },
    { id: 'ro-f', type: 'filter', name: 'the drumming of it all', ftype: 'bandpass', freq: 560, Q: 0.5 },
    { id: 'ro-g', type: 'gain', name: 'the drumming of it all, how much', gain: 0.62 },
    { id: 'ro-m1', type: 'math', name: 'moves it', mul: 0.4 },
    { id: 'lo-f', type: 'filter', name: 'the room under it', ftype: 'lowpass', freq: 170, Q: 0.7 },
    { id: 'lo-g', type: 'gain', name: 'the room under it, how much', gain: 0.8 },
    { id: 'lo-m1', type: 'math', name: 'moves it', mul: 0.4 },
    { id: 'ou-f', type: 'filter', name: 'the rain outside', ftype: 'bandpass', freq: 1700, Q: 0.5 },
    { id: 'ou-g', type: 'gain', name: 'the rain outside, how much', gain: 0.16 },
    { id: 'ou-m1', type: 'math', name: 'moves it', mul: 0.12 },
    { id: 'a-f', type: 'filter', name: 'drops', ftype: 'bandpass', freq: 1150, Q: 0.9 },
    { id: 'a-p', type: 'noise', name: 'each its own brightness', freq: 600, steps: 256, loopLen: 1, rate: 0.0017, level: 480 },
    { id: 'a-s', type: 'osc', name: 'struck and dying away', wave: 'custom', harm: { real: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], imag: [0, 0.9963, 0.4926, 0.3223, 0.2353, 0.1819, 0.1452, 0.1181, 0.0972, 0.0805, 0.0667, 0.0551, 0.0453, 0.0368, 0.0295, 0.0232, 0.0178, 0.013, 0.009, 0.0055, 0.0025] }, freq: 43, freqMod: 43, level: 0.5 },
    { id: 'a-w', type: 'noise', name: 'never evenly', freq: 600, steps: 256, loopLen: 1, rate: 0.000744, level: 0.45 },
    { id: 'a-g1', type: 'gain', name: 'drops', gain: 0.5 },
    { id: 'a-g2', type: 'gain', name: 'drops', gain: 0.5 },
    { id: 'a-g3', type: 'gain', name: 'drops', gain: 0.5 },
    { id: 'a-g4', type: 'gain', name: 'drops', gain: 0.5 },
    { id: 'a-r1', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.00117, level: 1.6 },
    { id: 'a-a1', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'a-r2', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000959, level: 1.6 },
    { id: 'a-a2', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'a-l', type: 'gain', name: 'drops, how much', gain: 3.2 },
    { id: 'b-f', type: 'filter', name: 'bigger drops', ftype: 'bandpass', freq: 760, Q: 1 },
    { id: 'b-p', type: 'noise', name: 'each its own brightness', freq: 600, steps: 256, loopLen: 1, rate: 0.00091, level: 260 },
    { id: 'b-s', type: 'osc', name: 'struck and dying away', wave: 'custom', harm: { real: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], imag: [0, 0.9963, 0.4926, 0.3223, 0.2353, 0.1819, 0.1452, 0.1181, 0.0972, 0.0805, 0.0667, 0.0551, 0.0453, 0.0368, 0.0295, 0.0232, 0.0178, 0.013, 0.009, 0.0055, 0.0025] }, freq: 23, freqMod: 23, level: 0.5 },
    { id: 'b-w', type: 'noise', name: 'never evenly', freq: 600, steps: 256, loopLen: 1, rate: 0.000398, level: 0.45 },
    { id: 'b-g1', type: 'gain', name: 'bigger drops', gain: 0.5 },
    { id: 'b-g2', type: 'gain', name: 'bigger drops', gain: 0.5 },
    { id: 'b-g3', type: 'gain', name: 'bigger drops', gain: 0.5 },
    { id: 'b-g4', type: 'gain', name: 'bigger drops', gain: 0.5 },
    { id: 'b-g5', type: 'gain', name: 'bigger drops', gain: 0.5 },
    { id: 'b-r1', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000628, level: 1.6 },
    { id: 'b-a1', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'b-r2', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000513, level: 1.6 },
    { id: 'b-a2', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'b-l', type: 'gain', name: 'bigger drops, how much', gain: 3.6 },
    { id: 'c-f', type: 'filter', name: 'what runs off the edge above', ftype: 'bandpass', freq: 420, Q: 1.1 },
    { id: 'c-p', type: 'noise', name: 'each its own brightness', freq: 600, steps: 256, loopLen: 1, rate: 0.000249, level: 130 },
    { id: 'c-s', type: 'osc', name: 'struck and dying away', wave: 'custom', harm: { real: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], imag: [0, 0.9963, 0.4926, 0.3223, 0.2353, 0.1819, 0.1452, 0.1181, 0.0972, 0.0805, 0.0667, 0.0551, 0.0453, 0.0368, 0.0295, 0.0232, 0.0178, 0.013, 0.009, 0.0055, 0.0025] }, freq: 6.3, freqMod: 6.3, level: 0.5 },
    { id: 'c-w', type: 'noise', name: 'never evenly', freq: 600, steps: 256, loopLen: 1, rate: 0.000109, level: 0.45 },
    { id: 'c-g1', type: 'gain', name: 'what runs off the edge above', gain: 0.5 },
    { id: 'c-g2', type: 'gain', name: 'what runs off the edge above', gain: 0.5 },
    { id: 'c-g3', type: 'gain', name: 'what runs off the edge above', gain: 0.5 },
    { id: 'c-g4', type: 'gain', name: 'what runs off the edge above', gain: 0.5 },
    { id: 'c-g5', type: 'gain', name: 'what runs off the edge above', gain: 0.5 },
    { id: 'c-g6', type: 'gain', name: 'what runs off the edge above', gain: 0.5 },
    { id: 'c-r1', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.000172, level: 1.6 },
    { id: 'c-a1', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'c-r2', type: 'noise', name: 'some louder', freq: 600, steps: 256, loopLen: 1, rate: 0.00014, level: 1.6 },
    { id: 'c-a2', type: 'gain', name: 'some louder', gain: 0 },
    { id: 'c-l', type: 'gain', name: 'what runs off the edge above, how much', gain: 4.4 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 3400, Q: 0.2 },
    { id: 'air', type: 'send', name: 'air', gain: 0.05 },
    { id: 'out', type: 'out', name: 'output', gain: 0.13 },
  ], cables: [
    { from: 'd1', to: 'n1', port: 'rate' }, { from: 'd2', to: 'n2', port: 'rate' },
    { from: 'w1', to: 'gust' }, { from: 'w2', to: 'gust' },
    { from: 'sh', to: 'sum' },
    { from: 'sh', to: 's1-f' }, { from: 's1-f', to: 's1-g' }, { from: 's1-g', to: 'sum' },
    { from: 'sh', to: 's2-f' }, { from: 's2-f', to: 's2-g' }, { from: 's2-g', to: 'sum' },
    { from: 'sh', to: 's3-f' }, { from: 's3-f', to: 's3-g' }, { from: 's3-g', to: 'sum' },
    { from: 'n1', to: 'ro-f' }, { from: 'ro-f', to: 'ro-g' }, { from: 'gust', to: 'ro-m1' }, { from: 'ro-m1', to: 'ro-g', port: 'gain' }, { from: 'ro-g', to: 'sh' },
    { from: 'n2', to: 'lo-f' }, { from: 'lo-f', to: 'lo-g' }, { from: 'gust', to: 'lo-m1' }, { from: 'lo-m1', to: 'lo-g', port: 'gain' }, { from: 'lo-g', to: 'sum' },
    { from: 'n2', to: 'ou-f' }, { from: 'ou-f', to: 'ou-g' }, { from: 'gust', to: 'ou-m1' }, { from: 'ou-m1', to: 'ou-g', port: 'gain' }, { from: 'ou-g', to: 'sum' },
    { from: 'n2', to: 'a-f' }, { from: 'a-p', to: 'a-f', port: 'freq' }, { from: 'a-w', to: 'a-s', port: 'freq' }, { from: 'a-f', to: 'a-g1' }, { from: 'a-s', to: 'a-g1', port: 'gain' }, { from: 'a-g1', to: 'a-g2' }, { from: 'a-s', to: 'a-g2', port: 'gain' }, { from: 'a-g2', to: 'a-g3' }, { from: 'a-s', to: 'a-g3', port: 'gain' }, { from: 'a-g3', to: 'a-g4' }, { from: 'a-s', to: 'a-g4', port: 'gain' }, { from: 'a-g4', to: 'a-a1' }, { from: 'a-r1', to: 'a-a1', port: 'gain' }, { from: 'a-a1', to: 'a-a2' }, { from: 'a-r2', to: 'a-a2', port: 'gain' }, { from: 'a-a2', to: 'a-l' }, { from: 'a-l', to: 'sh' },
    { from: 'n1', to: 'b-f' }, { from: 'b-p', to: 'b-f', port: 'freq' }, { from: 'b-w', to: 'b-s', port: 'freq' }, { from: 'b-f', to: 'b-g1' }, { from: 'b-s', to: 'b-g1', port: 'gain' }, { from: 'b-g1', to: 'b-g2' }, { from: 'b-s', to: 'b-g2', port: 'gain' }, { from: 'b-g2', to: 'b-g3' }, { from: 'b-s', to: 'b-g3', port: 'gain' }, { from: 'b-g3', to: 'b-g4' }, { from: 'b-s', to: 'b-g4', port: 'gain' }, { from: 'b-g4', to: 'b-g5' }, { from: 'b-s', to: 'b-g5', port: 'gain' }, { from: 'b-g5', to: 'b-a1' }, { from: 'b-r1', to: 'b-a1', port: 'gain' }, { from: 'b-a1', to: 'b-a2' }, { from: 'b-r2', to: 'b-a2', port: 'gain' }, { from: 'b-a2', to: 'b-l' }, { from: 'b-l', to: 'sh' },
    { from: 'n2', to: 'c-f' }, { from: 'c-p', to: 'c-f', port: 'freq' }, { from: 'c-w', to: 'c-s', port: 'freq' }, { from: 'c-f', to: 'c-g1' }, { from: 'c-s', to: 'c-g1', port: 'gain' }, { from: 'c-g1', to: 'c-g2' }, { from: 'c-s', to: 'c-g2', port: 'gain' }, { from: 'c-g2', to: 'c-g3' }, { from: 'c-s', to: 'c-g3', port: 'gain' }, { from: 'c-g3', to: 'c-g4' }, { from: 'c-s', to: 'c-g4', port: 'gain' }, { from: 'c-g4', to: 'c-g5' }, { from: 'c-s', to: 'c-g5', port: 'gain' }, { from: 'c-g5', to: 'c-g6' }, { from: 'c-s', to: 'c-g6', port: 'gain' }, { from: 'c-g6', to: 'c-a1' }, { from: 'c-r1', to: 'c-a1', port: 'gain' }, { from: 'c-a1', to: 'c-a2' }, { from: 'c-r2', to: 'c-a2', port: 'gain' }, { from: 'c-a2', to: 'c-l' }, { from: 'c-l', to: 'sh' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — STORM WIND': { group: 'WEATHER', project: 'dino', name: 'The wind of a storm through the jungle (goes on until let go)', kind: 'engine', dur: 20, nodes: [
    { id: 'n1', type: 'noise', name: 'roll one', freq: 200, steps: 256, loopLen: 11.3, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'roll two', freq: 200, steps: 256, loopLen: 7.9, rate: 1, level: 1 },
    { id: 'd1', type: 'osc', name: 'drift one', wave: 'sine', freq: 0.071, level: 0.03 },
    { id: 'd2', type: 'osc', name: 'drift two', wave: 'sine', freq: 0.053, level: 0.04 },
    { id: 'w1', type: 'noise', name: 'gusts', freq: 600, steps: 256, loopLen: 1, rate: 0.0000115, level: 0.62 },
    { id: 'w2', type: 'noise', name: 'slower gusts', freq: 600, steps: 256, loopLen: 1, rate: 0.00000354, level: 0.42 },
    { id: 'w3', type: 'noise', name: 'buffets', freq: 600, steps: 256, loopLen: 1, rate: 0.0000542, level: 0.4 },
    { id: 'gust', type: 'math', name: 'gusts', mul: 1 },
    { id: 'bo-f', type: 'filter', name: 'its body', ftype: 'bandpass', freq: 270, Q: 0.7 },
    { id: 'bo-g', type: 'gain', name: 'its body, how much', gain: 1.15 },
    { id: 'bo-m1', type: 'math', name: 'moves it', mul: 0.85 },
    { id: 'bo-m2', type: 'math', name: 'moves it', mul: 130 },
    { id: 'ho-f', type: 'filter', name: 'round the trunks', ftype: 'bandpass', freq: 560, Q: 1.7 },
    { id: 'ho-g', type: 'gain', name: 'round the trunks, how much', gain: 0.55 },
    { id: 'ho-m1', type: 'math', name: 'moves it', mul: 0.6 },
    { id: 'ho-m2', type: 'math', name: 'moves it', mul: 260 },
    { id: 'h2-f', type: 'filter', name: 'through the branches', ftype: 'bandpass', freq: 1050, Q: 1.4 },
    { id: 'h2-g', type: 'gain', name: 'through the branches, how much', gain: 0.26 },
    { id: 'h2-m1', type: 'math', name: 'moves it', mul: 0.34 },
    { id: 'h2-m2', type: 'math', name: 'moves it', mul: 420 },
    { id: 's1', type: 'noise', name: 'leaves torn about', freq: 600, steps: 256, loopLen: 1, rate: 0.000354, level: 0.45 },
    { id: 'le-f', type: 'filter', name: 'leaves torn about', ftype: 'bandpass', freq: 2700, Q: 0.45 },
    { id: 'le-g', type: 'gain', name: 'leaves torn about, how much', gain: 0.36 },
    { id: 'le-m1', type: 'math', name: 'moves it', mul: 0.34 },
    { id: 'le-m2', type: 'math', name: 'moves it', mul: 500 },
    { id: 'le-a', type: 'gain', name: 'leaves torn about', gain: 0.7 },
    { id: 'bu-f', type: 'filter', name: 'buffets', ftype: 'lowpass', freq: 95, Q: 0.8 },
    { id: 'bu-g', type: 'gain', name: 'buffets, how much', gain: 1.6 },
    { id: 'bu-m1', type: 'math', name: 'moves it', mul: 1.1 },
    { id: 'bu-a', type: 'gain', name: 'buffets', gain: 0.6 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 7000, Q: 0.3 },
    { id: 'air', type: 'send', name: 'air', gain: 0.01 },
    { id: 'out', type: 'out', name: 'output', gain: 0.14 },
  ], cables: [
    { from: 'd1', to: 'n1', port: 'rate' }, { from: 'd2', to: 'n2', port: 'rate' },
    { from: 'w1', to: 'gust' }, { from: 'w2', to: 'gust' },
    { from: 'n1', to: 'bo-f' }, { from: 'bo-f', to: 'bo-g' }, { from: 'gust', to: 'bo-m1' }, { from: 'bo-m1', to: 'bo-g', port: 'gain' }, { from: 'gust', to: 'bo-m2' }, { from: 'bo-m2', to: 'bo-f', port: 'freq' }, { from: 'bo-g', to: 'sum' },
    { from: 'n2', to: 'ho-f' }, { from: 'ho-f', to: 'ho-g' }, { from: 'gust', to: 'ho-m1' }, { from: 'ho-m1', to: 'ho-g', port: 'gain' }, { from: 'gust', to: 'ho-m2' }, { from: 'ho-m2', to: 'ho-f', port: 'freq' }, { from: 'ho-g', to: 'sum' },
    { from: 'n1', to: 'h2-f' }, { from: 'h2-f', to: 'h2-g' }, { from: 'w1', to: 'h2-m1' }, { from: 'h2-m1', to: 'h2-g', port: 'gain' }, { from: 'gust', to: 'h2-m2' }, { from: 'h2-m2', to: 'h2-f', port: 'freq' }, { from: 'h2-g', to: 'sum' },
    { from: 'n2', to: 'le-f' }, { from: 'le-f', to: 'le-g' }, { from: 'gust', to: 'le-m1' }, { from: 'le-m1', to: 'le-g', port: 'gain' }, { from: 'gust', to: 'le-m2' }, { from: 'le-m2', to: 'le-f', port: 'freq' }, { from: 'le-g', to: 'le-a' }, { from: 's1', to: 'le-a', port: 'gain' }, { from: 'le-a', to: 'sum' },
    { from: 'n1', to: 'bu-f' }, { from: 'bu-f', to: 'bu-g' }, { from: 'gust', to: 'bu-m1' }, { from: 'bu-m1', to: 'bu-g', port: 'gain' }, { from: 'bu-g', to: 'bu-a' }, { from: 'w3', to: 'bu-a', port: 'gain' }, { from: 'bu-a', to: 'sum' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — THUNDER NEAR': { group: 'WEATHER', project: 'dino', name: 'Lightning close by: a tearing crack, then the boom rolling off', kind: 'perc', dur: 6.4, nodes: [
    { id: 'n1', type: 'noise', name: 'roll one', freq: 200, steps: 256, loopLen: 11.3, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'roll two', freq: 200, steps: 256, loopLen: 7.9, rate: 1, level: 1 },
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'n3', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1.3, rate: 1, level: 1 },
    { id: 'te', type: 'noise', name: 'tearing', freq: 97, steps: 1, loopLen: 1, rate: 1, level: 0.75 },
    { id: 't2', type: 'noise', name: 'tearing', freq: 41, steps: 1, loopLen: 1.3, rate: 1, level: 0.6 },
    { id: 'cr-f', type: 'filter', name: 'the air torn', ftype: 'bandpass', freq: 2300, Q: 0.4 },
    { id: 'cr-g', type: 'gain', name: 'the air torn', gain: 0 },
    { id: 'cr-e1', type: 'env', name: 'the air torn', peak: 1.1, attack: 0, decay: 0.05, sustain: 0 },
    { id: 'cr-e2', type: 'env', name: 'the air torn', peak: 0.8, attack: 0, decay: 0.05, sustain: 0, delay: 0.05 },
    { id: 'cr-e3', type: 'env', name: 'the air torn', peak: 1.35, attack: 0, decay: 0.09, sustain: 0, delay: 0.115 },
    { id: 'cr-e4', type: 'env', name: 'the air torn', peak: 0.75, attack: 0, decay: 0.07, sustain: 0, delay: 0.215 },
    { id: 'cr-e5', type: 'env', name: 'the air torn', peak: 1.25, attack: 0, decay: 0.16, sustain: 0, delay: 0.3 },
    { id: 'cr-e6', type: 'env', name: 'the air torn', peak: 0.5, attack: 0, decay: 0.12, sustain: 0, delay: 0.47 },
    { id: 'cr-a', type: 'gain', name: 'the air torn', gain: 0.5 },
    { id: 'cr-b', type: 'gain', name: 'the air torn', gain: 0.7 },
    { id: 'cr-d', type: 'delay', name: 'the air torn, how late', time: 0.012, feedback: 0, tone: 9000, wet: 1, dry: 0.6 },
    { id: 'cl-f', type: 'filter', name: 'its strokes', ftype: 'bandpass', freq: 560, Q: 0.5 },
    { id: 'cl-g', type: 'gain', name: 'its strokes', gain: 0 },
    { id: 'cl-e1', type: 'env', name: 'its strokes', peak: 1.5, attack: 0, decay: 0.16, sustain: 0 },
    { id: 'cl-e2', type: 'env', name: 'its strokes', peak: 1.9, attack: 0.002, decay: 0.26, sustain: 0, delay: 0.115 },
    { id: 'cl-e3', type: 'env', name: 'its strokes', peak: 2.1, attack: 0.003, decay: 0.5, sustain: 0, delay: 0.3 },
    { id: 'ro', type: 'noise', name: 'rolling', freq: 600, steps: 256, loopLen: 1, rate: 0.00011, level: 0.5 },
    { id: 'r2', type: 'noise', name: 'rolling', freq: 600, steps: 256, loopLen: 1, rate: 0.0000437, level: 0.3 },
    { id: 'bo-f', type: 'filter', name: 'the boom', ftype: 'lowpass', freq: 105, Q: 0.9 },
    { id: 'bo-g', type: 'gain', name: 'the boom', gain: 0 },
    { id: 'bo-e1', type: 'env', name: 'the boom', peak: 2.6, attack: 0.01, decay: 0.6, sustain: 0, attackCurve: 'lin', floor: 0.078, delay: 0.02 },
    { id: 'bo-e2', type: 'env', name: 'the boom', peak: 4.2, attack: 0.05, decay: 1.5, sustain: 0, attackCurve: 'lin', floor: 0.13, delay: 0.3 },
    { id: 'bo-e3', type: 'env', name: 'the boom', peak: 2.8, attack: 0.2, decay: 1.5, sustain: 0, attackCurve: 'lin', floor: 0.084, delay: 1.15 },
    { id: 'bo-e4', type: 'env', name: 'the boom', peak: 1.9, attack: 0.35, decay: 1.6, sustain: 0, attackCurve: 'lin', floor: 0.057, delay: 2.2 },
    { id: 'bo-e5', type: 'env', name: 'the boom', peak: 1.1, attack: 0.5, decay: 1.7, sustain: 0, attackCurve: 'lin', floor: 0.0044, delay: 3.4 },
    { id: 'bo-a', type: 'gain', name: 'the boom', gain: 0.72 },
    { id: 'mi-f', type: 'filter', name: 'rolling off over the land', ftype: 'bandpass', freq: 235, Q: 0.6 },
    { id: 'mi-g', type: 'gain', name: 'rolling off over the land', gain: 0 },
    { id: 'mi-e1', type: 'env', name: 'rolling off over the land', peak: 1.6, attack: 0.04, decay: 1.1, sustain: 0, attackCurve: 'lin', floor: 0.048, delay: 0.3 },
    { id: 'mi-e2', type: 'env', name: 'rolling off over the land', peak: 1.25, attack: 0.2, decay: 1.3, sustain: 0, attackCurve: 'lin', floor: 0.037, delay: 1 },
    { id: 'mi-e3', type: 'env', name: 'rolling off over the land', peak: 0.8, attack: 0.35, decay: 1.4, sustain: 0, attackCurve: 'lin', floor: 0.024, delay: 2 },
    { id: 'mi-e4', type: 'env', name: 'rolling off over the land', peak: 0.45, attack: 0.5, decay: 1.6, sustain: 0, attackCurve: 'lin', floor: 0.0018, delay: 3.2 },
    { id: 'mi-a', type: 'gain', name: 'rolling off over the land', gain: 0.65 },
    { id: 'mi-b', type: 'gain', name: 'rolling off over the land', gain: 0.75 },
    { id: 'hi-f', type: 'filter', name: 'off the hills', ftype: 'bandpass', freq: 640, Q: 0.5 },
    { id: 'hi-g', type: 'gain', name: 'off the hills', gain: 0 },
    { id: 'hi-e1', type: 'env', name: 'off the hills', peak: 0.42, attack: 0.1, decay: 1.2, sustain: 0, attackCurve: 'lin', floor: 0.013, delay: 0.42 },
    { id: 'hi-e2', type: 'env', name: 'off the hills', peak: 0.2, attack: 0.3, decay: 1.4, sustain: 0, attackCurve: 'lin', floor: 0.0008, delay: 1.5 },
    { id: 'hi-a', type: 'gain', name: 'off the hills', gain: 0.6 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>cr-f', type: 'math', name: 'tone moves it', mul: 600 },
    { id: 't>cl-f', type: 'math', name: 'tone moves it', mul: 130 },
    { id: 't>bo-f', type: 'math', name: 'tone moves it', mul: 14 },
    { id: 't>n1', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.12 },
    { id: 't>n', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 'd1', type: 'noise', name: 'thrown once a play', freq: 1, steps: 1, loopLen: 0.9, rate: 1, level: 1 },
    { id: 'd1>cr-d', type: 'math', name: 'the throw moves it', mul: 0.02 },
    { id: 'd1>mi-f', type: 'math', name: 'the throw moves it', mul: 40 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 6000, Q: 0.4 },
    { id: 'air', type: 'send', name: 'air', gain: 0.16 },
    { id: 'out', type: 'out', name: 'output', gain: 0.52 },
  ], cables: [
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e1', to: 'cr-g', port: 'gain' }, { from: 'cr-e2', to: 'cr-g', port: 'gain' }, { from: 'cr-e3', to: 'cr-g', port: 'gain' }, { from: 'cr-e4', to: 'cr-g', port: 'gain' }, { from: 'cr-e5', to: 'cr-g', port: 'gain' }, { from: 'cr-e6', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'cr-a' }, { from: 'te', to: 'cr-a', port: 'gain' }, { from: 'cr-a', to: 'cr-b' }, { from: 't2', to: 'cr-b', port: 'gain' }, { from: 'cr-b', to: 'cr-d' }, { from: 'cr-d', to: 'sum' },
    { from: 'n3', to: 'cl-f' }, { from: 'cl-f', to: 'cl-g' }, { from: 'cl-e1', to: 'cl-g', port: 'gain' }, { from: 'cl-e2', to: 'cl-g', port: 'gain' }, { from: 'cl-e3', to: 'cl-g', port: 'gain' }, { from: 'cl-g', to: 'sum' },
    { from: 'n1', to: 'bo-f' }, { from: 'bo-f', to: 'bo-g' }, { from: 'bo-e1', to: 'bo-g', port: 'gain' }, { from: 'bo-e2', to: 'bo-g', port: 'gain' }, { from: 'bo-e3', to: 'bo-g', port: 'gain' }, { from: 'bo-e4', to: 'bo-g', port: 'gain' }, { from: 'bo-e5', to: 'bo-g', port: 'gain' }, { from: 'bo-g', to: 'bo-a' }, { from: 'ro', to: 'bo-a', port: 'gain' }, { from: 'bo-a', to: 'sum' },
    { from: 'n2', to: 'mi-f' }, { from: 'mi-f', to: 'mi-g' }, { from: 'mi-e1', to: 'mi-g', port: 'gain' }, { from: 'mi-e2', to: 'mi-g', port: 'gain' }, { from: 'mi-e3', to: 'mi-g', port: 'gain' }, { from: 'mi-e4', to: 'mi-g', port: 'gain' }, { from: 'mi-g', to: 'mi-a' }, { from: 'ro', to: 'mi-a', port: 'gain' }, { from: 'mi-a', to: 'mi-b' }, { from: 'r2', to: 'mi-b', port: 'gain' }, { from: 'mi-b', to: 'sum' },
    { from: 'n2', to: 'hi-f' }, { from: 'hi-f', to: 'hi-g' }, { from: 'hi-e1', to: 'hi-g', port: 'gain' }, { from: 'hi-e2', to: 'hi-g', port: 'gain' }, { from: 'hi-g', to: 'hi-a' }, { from: 'r2', to: 'hi-a', port: 'gain' }, { from: 'hi-a', to: 'sum' },
    { from: 'tone', to: 't>cr-f' }, { from: 't>cr-f', to: 'cr-f', port: 'freq' }, { from: 'tone', to: 't>cl-f' }, { from: 't>cl-f', to: 'cl-f', port: 'freq' }, { from: 'tone', to: 't>bo-f' }, { from: 't>bo-f', to: 'bo-f', port: 'freq' }, { from: 'tone', to: 't>n1' }, { from: 't>n1', to: 'n1', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>n' }, { from: 't>n', to: 'n', port: 'rate' },
    { from: 'd1', to: 'd1>cr-d' }, { from: 'd1>cr-d', to: 'cr-d', port: 'time' }, { from: 'd1', to: 'd1>mi-f' }, { from: 'd1>mi-f', to: 'mi-f', port: 'freq' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
  'DINO — THUNDER FAR': { group: 'WEATHER', project: 'dino', name: 'Thunder a long way off: only the roll', kind: 'perc', dur: 7.5, nodes: [
    { id: 'n1', type: 'noise', name: 'roll one', freq: 200, steps: 256, loopLen: 11.3, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'roll two', freq: 200, steps: 256, loopLen: 7.9, rate: 1, level: 1 },
    { id: 'ro', type: 'noise', name: 'rolling', freq: 600, steps: 256, loopLen: 1, rate: 0.0000854, level: 0.48 },
    { id: 'r2', type: 'noise', name: 'rolling', freq: 600, steps: 256, loopLen: 1, rate: 0.0000354, level: 0.3 },
    { id: 'bo-f', type: 'filter', name: 'the roll', ftype: 'lowpass', freq: 98, Q: 0.8 },
    { id: 'bo-g', type: 'gain', name: 'the roll', gain: 0 },
    { id: 'bo-e1', type: 'env', name: 'the roll', peak: 1.5, attack: 0.45, decay: 1.4, sustain: 0, attackCurve: 'lin', floor: 0.045 },
    { id: 'bo-e2', type: 'env', name: 'the roll', peak: 2.3, attack: 0.5, decay: 1.5, sustain: 0, attackCurve: 'lin', floor: 0.069, delay: 0.75 },
    { id: 'bo-e3', type: 'env', name: 'the roll', peak: 1.7, attack: 0.5, decay: 1.7, sustain: 0, attackCurve: 'lin', floor: 0.051, delay: 1.9 },
    { id: 'bo-e4', type: 'env', name: 'the roll', peak: 1.2, attack: 0.6, decay: 1.7, sustain: 0, attackCurve: 'lin', floor: 0.036, delay: 3.1 },
    { id: 'bo-e5', type: 'env', name: 'the roll', peak: 0.7, attack: 0.7, decay: 1.8, sustain: 0, attackCurve: 'lin', floor: 0.0028, delay: 4.4 },
    { id: 'bo-a', type: 'gain', name: 'the roll', gain: 0.65 },
    { id: 'mi-f', type: 'filter', name: 'its upper part', ftype: 'bandpass', freq: 205, Q: 0.6 },
    { id: 'mi-g', type: 'gain', name: 'its upper part', gain: 0 },
    { id: 'mi-e1', type: 'env', name: 'its upper part', peak: 0.75, attack: 0.45, decay: 1.2, sustain: 0, attackCurve: 'lin', floor: 0.022, delay: 0.05 },
    { id: 'mi-e2', type: 'env', name: 'its upper part', peak: 1.1, attack: 0.45, decay: 1.4, sustain: 0, attackCurve: 'lin', floor: 0.033, delay: 0.75 },
    { id: 'mi-e3', type: 'env', name: 'its upper part', peak: 0.75, attack: 0.6, decay: 1.5, sustain: 0, attackCurve: 'lin', floor: 0.022, delay: 2 },
    { id: 'mi-e4', type: 'env', name: 'its upper part', peak: 0.45, attack: 0.7, decay: 1.6, sustain: 0, attackCurve: 'lin', floor: 0.0018, delay: 3.3 },
    { id: 'mi-a', type: 'gain', name: 'its upper part', gain: 0.6 },
    { id: 'mi-b', type: 'gain', name: 'its upper part', gain: 0.75 },
    { id: 'up-f', type: 'filter', name: 'what a small speaker plays of it', ftype: 'bandpass', freq: 420, Q: 0.7 },
    { id: 'up-g', type: 'gain', name: 'what a small speaker plays of it', gain: 0 },
    { id: 'up-e1', type: 'env', name: 'what a small speaker plays of it', peak: 0.3, attack: 0.45, decay: 1.1, sustain: 0, attackCurve: 'lin', floor: 0.009, delay: 0.05 },
    { id: 'up-e2', type: 'env', name: 'what a small speaker plays of it', peak: 0.42, attack: 0.45, decay: 1.3, sustain: 0, attackCurve: 'lin', floor: 0.013, delay: 0.8 },
    { id: 'up-e3', type: 'env', name: 'what a small speaker plays of it', peak: 0.28, attack: 0.6, decay: 1.4, sustain: 0, attackCurve: 'lin', floor: 0.0084, delay: 2.1 },
    { id: 'up-e4', type: 'env', name: 'what a small speaker plays of it', peak: 0.16, attack: 0.7, decay: 1.5, sustain: 0, attackCurve: 'lin', floor: 0.00064, delay: 3.4 },
    { id: 'up-a', type: 'gain', name: 'what a small speaker plays of it', gain: 0.65 },
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 't>bo-f', type: 'math', name: 'tone moves it', mul: 16 },
    { id: 't>mi-f', type: 'math', name: 'tone moves it', mul: 34 },
    { id: 't>n1', type: 'math', name: 'tone moves it', mul: 0.12 },
    { id: 't>n2', type: 'math', name: 'tone moves it', mul: -0.12 },
    { id: 't>ro', type: 'math', name: 'tone moves it', mul: 0.00003 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'top', type: 'filter', name: 'top end off', ftype: 'lowpass', freq: 1100, Q: 0 },
    { id: 'air', type: 'send', name: 'air', gain: 0.12 },
    { id: 'out', type: 'out', name: 'output', gain: 0.62 },
  ], cables: [
    { from: 'n1', to: 'bo-f' }, { from: 'bo-f', to: 'bo-g' }, { from: 'bo-e1', to: 'bo-g', port: 'gain' }, { from: 'bo-e2', to: 'bo-g', port: 'gain' }, { from: 'bo-e3', to: 'bo-g', port: 'gain' }, { from: 'bo-e4', to: 'bo-g', port: 'gain' }, { from: 'bo-e5', to: 'bo-g', port: 'gain' }, { from: 'bo-g', to: 'bo-a' }, { from: 'ro', to: 'bo-a', port: 'gain' }, { from: 'bo-a', to: 'sum' },
    { from: 'n2', to: 'mi-f' }, { from: 'mi-f', to: 'mi-g' }, { from: 'mi-e1', to: 'mi-g', port: 'gain' }, { from: 'mi-e2', to: 'mi-g', port: 'gain' }, { from: 'mi-e3', to: 'mi-g', port: 'gain' }, { from: 'mi-e4', to: 'mi-g', port: 'gain' }, { from: 'mi-g', to: 'mi-a' }, { from: 'ro', to: 'mi-a', port: 'gain' }, { from: 'mi-a', to: 'mi-b' }, { from: 'r2', to: 'mi-b', port: 'gain' }, { from: 'mi-b', to: 'sum' },
    { from: 'n2', to: 'up-f' }, { from: 'up-f', to: 'up-g' }, { from: 'up-e1', to: 'up-g', port: 'gain' }, { from: 'up-e2', to: 'up-g', port: 'gain' }, { from: 'up-e3', to: 'up-g', port: 'gain' }, { from: 'up-e4', to: 'up-g', port: 'gain' }, { from: 'up-g', to: 'up-a' }, { from: 'ro', to: 'up-a', port: 'gain' }, { from: 'up-a', to: 'sum' },
    { from: 'tone', to: 't>bo-f' }, { from: 't>bo-f', to: 'bo-f', port: 'freq' }, { from: 'tone', to: 't>mi-f' }, { from: 't>mi-f', to: 'mi-f', port: 'freq' }, { from: 'tone', to: 't>n1' }, { from: 't>n1', to: 'n1', port: 'rate' }, { from: 'tone', to: 't>n2' }, { from: 't>n2', to: 'n2', port: 'rate' }, { from: 'tone', to: 't>ro' }, { from: 't>ro', to: 'ro', port: 'rate' },
    { from: 'sum', to: 'top' }, { from: 'top', to: 'air' }, { from: 'top', to: 'out' },
  ] },
};
