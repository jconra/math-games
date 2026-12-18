// MADE BY THE SOUND LAB, do not edit it here: tools/sync.mjs pi-nebula, from the Sound Lab at commit afaed4e. Change the engine (engine.js) or a sound (sounds/pi-nebula.js) there and sync again.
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

// (noise/out/send are handled specially — they need the shared buffer / dest / reverb)
const BUILDERS = {
  osc: bOsc, filter: bFilter, gain: bGain, shaper: bShaper, delay: bDelay, env: bEnv, value: bValue, math: bMath,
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
// (Replaces the old graph analysis that only auto-stopped when EVERY audio path was gated by an
//  env-VCA — which read as "engine-brain": deleting one env could silently turn an SFX into a drone.)
export function patchAutoStopTime(patch) {
  let maxEnd = 0, hasEnv = false, hasHeld = false;
  for (const n of patch.nodes) {
    if (n.type !== 'env' || n.disabled) continue;
    hasEnv = true;
    const e = envEndTime(n);
    if (!isFinite(e)) hasHeld = true;                       // a held env (sustain>0, no timed hold)
    else maxEnd = Math.max(maxEnd, e);
  }
  if (!hasEnv) return null;                                 // no envelopes → deliberate drone (engines)
  if (hasHeld) return (patch.dur || 3) + 0.2;               // held env → voice lasts `dur`, then release/stop
  return maxEnd + 0.2;                                      // all one-shot → stop after the last envelope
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
    for (const src of b.starts) { try { src.start(b.at ?? t0); } catch (e) {} sources.push(src); }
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
//  pi-nebula's sounds (the Sound Lab's sounds/pi-nebula.js)
// ════════════════════════════════════════════════════════════════════════════════
export const PATCH_PRESETS = {

  // ════════════════════════════════════════════════════════════════════════════════
  //  PI NEBULA — the station's techno music (2026-11-24). The same text as the game's own list,
  //  math-games/pi-nebula/src/music/patches.js (TECHNO_PATCHES): a patch tuned here goes back there
  //  as it is. `project` says whose they are (the engine passes over it). Pitched ones are written
  //  at a C: the basses at C2, the rest at C4.
  // ════════════════════════════════════════════════════════════════════════════════
  // ── drums ──────────────────────────────────────────────────────────────────────────────────────────────────────
  // KICK: a sine with a fast pitch drop (the Sound Lab's SYNTH — KICK, a touch longer)
  'TECHNO — KICK': { group: 'MUSIC', project: 'pi-nebula', name: 'Kick', kind: 'perc', dur: 0.6, nodes: [
    { id: 'k-osc', type: 'osc', name: 'body', wave: 'sine', freq: 48, freqMod: 110 },
    { id: 'k-pit', type: 'env', name: 'pitch', peak: 1, attack: 0.001, decay: 0.07, sustain: 0 },
    { id: 'k-amp', type: 'env', name: 'amp', peak: 1, attack: 0.002, decay: 0.36, sustain: 0 },
    { id: 'k-g', type: 'gain', name: 'vca' },
    { id: 'out', type: 'out', name: 'output', gain: 0.85 },
  ], cables: [
    { from: 'k-pit', to: 'k-osc', port: 'freq' }, { from: 'k-osc', to: 'k-g' }, { from: 'k-amp', to: 'k-g', port: 'gain' }, { from: 'k-g', to: 'out' },
  ] },
  // LOFI KICK: rounder and shorter, its click filtered off
  'TECHNO — LOFI KICK': { group: 'MUSIC', project: 'pi-nebula', name: 'Lo-fi kick', kind: 'perc', dur: 0.5, nodes: [
    { id: 'k-osc', type: 'osc', name: 'body', wave: 'sine', freq: 46, freqMod: 70 },
    { id: 'k-pit', type: 'env', name: 'pitch', peak: 1, attack: 0.001, decay: 0.08, sustain: 0 },
    { id: 'k-amp', type: 'env', name: 'amp', peak: 1, attack: 0.003, decay: 0.3, sustain: 0 },
    { id: 'k-g', type: 'gain', name: 'vca' },
    { id: 'k-f', type: 'filter', name: 'soft', ftype: 'lowpass', freq: 900, Q: 0.7 },
    { id: 'out', type: 'out', name: 'output', gain: 0.8 },
  ], cables: [
    { from: 'k-pit', to: 'k-osc', port: 'freq' }, { from: 'k-osc', to: 'k-g' }, { from: 'k-amp', to: 'k-g', port: 'gain' }, { from: 'k-g', to: 'k-f' }, { from: 'k-f', to: 'out' },
  ] },
  // HEAVY KICK: a deeper drop and a longer boom, for the half-time beat
  'TECHNO — HEAVY KICK': { group: 'MUSIC', project: 'pi-nebula', name: 'Heavy kick', kind: 'perc', dur: 0.8, nodes: [
    { id: 'k-osc', type: 'osc', name: 'body', wave: 'sine', freq: 42, freqMod: 130 },
    { id: 'k-pit', type: 'env', name: 'pitch', peak: 1, attack: 0.001, decay: 0.09, sustain: 0 },
    { id: 'k-amp', type: 'env', name: 'amp', peak: 1, attack: 0.002, decay: 0.5, sustain: 0 },
    { id: 'k-g', type: 'gain', name: 'vca' },
    { id: 'k-sh', type: 'shaper', name: 'warmth', grit: 0.12 },
    { id: 'out', type: 'out', name: 'output', gain: 0.85 },
  ], cables: [
    { from: 'k-pit', to: 'k-osc', port: 'freq' }, { from: 'k-osc', to: 'k-g' }, { from: 'k-amp', to: 'k-g', port: 'gain' }, { from: 'k-g', to: 'k-sh' }, { from: 'k-sh', to: 'out' },
  ] },
  // SNARE: a triangle body and band-passed noise (the Sound Lab's SYNTH — SNARE, its hiss band-passed, not high-passed)
  'TECHNO — SNARE': { group: 'MUSIC', project: 'pi-nebula', name: 'Snare', kind: 'perc', dur: 0.4, nodes: [
    { id: 's-osc', type: 'osc', name: 'body', wave: 'triangle', freq: 180, freqMod: 60 },
    { id: 's-pit', type: 'env', name: 'pitch', peak: 1, attack: 0.001, decay: 0.05, sustain: 0 },
    { id: 's-tg', type: 'gain', name: 'body vca' },
    { id: 's-te', type: 'env', name: 'body amp', peak: 0.5, attack: 0.001, decay: 0.1, sustain: 0 },
    { id: 's-nz', type: 'noise', name: 'snap', freq: 600, steps: 256, rate: 1, level: 1, loopLen: 0.4 },
    { id: 's-nf', type: 'filter', name: 'snap tone', ftype: 'bandpass', freq: 1900, Q: 0.8 },
    { id: 's-ng', type: 'gain', name: 'snap vca' },
    { id: 's-ne', type: 'env', name: 'snap amp', peak: 0.8, attack: 0.001, decay: 0.14, sustain: 0 },
    { id: 'send', type: 'send', name: 'room', gain: 0.12 },
    { id: 'out', type: 'out', name: 'output', gain: 0.8 },
  ], cables: [
    { from: 's-pit', to: 's-osc', port: 'freq' }, { from: 's-osc', to: 's-tg' }, { from: 's-te', to: 's-tg', port: 'gain' }, { from: 's-tg', to: 'out' },
    { from: 's-nz', to: 's-nf' }, { from: 's-nf', to: 's-ng' }, { from: 's-ne', to: 's-ng', port: 'gain' }, { from: 's-ng', to: 'out' }, { from: 's-ng', to: 'send' },
  ] },
  // LOFI SNARE: duller and shorter, more room
  'TECHNO — LOFI SNARE': { group: 'MUSIC', project: 'pi-nebula', name: 'Lo-fi snare', kind: 'perc', dur: 0.4, nodes: [
    { id: 's-osc', type: 'osc', name: 'body', wave: 'triangle', freq: 170, freqMod: 40 },
    { id: 's-pit', type: 'env', name: 'pitch', peak: 1, attack: 0.001, decay: 0.05, sustain: 0 },
    { id: 's-tg', type: 'gain', name: 'body vca' },
    { id: 's-te', type: 'env', name: 'body amp', peak: 0.45, attack: 0.002, decay: 0.09, sustain: 0 },
    { id: 's-nz', type: 'noise', name: 'snap', freq: 600, steps: 256, rate: 1, level: 1, loopLen: 0.4 },
    { id: 's-nf', type: 'filter', name: 'snap tone', ftype: 'bandpass', freq: 1500, Q: 0.7 },
    { id: 's-nl', type: 'filter', name: 'dull', ftype: 'lowpass', freq: 3200, Q: 0.7 },
    { id: 's-ng', type: 'gain', name: 'snap vca' },
    { id: 's-ne', type: 'env', name: 'snap amp', peak: 0.75, attack: 0.002, decay: 0.11, sustain: 0 },
    { id: 'send', type: 'send', name: 'room', gain: 0.2 },
    { id: 'out', type: 'out', name: 'output', gain: 0.9 },
  ], cables: [
    { from: 's-pit', to: 's-osc', port: 'freq' }, { from: 's-osc', to: 's-tg' }, { from: 's-te', to: 's-tg', port: 'gain' }, { from: 's-tg', to: 'out' },
    { from: 's-nz', to: 's-nf' }, { from: 's-nf', to: 's-nl' }, { from: 's-nl', to: 's-ng' }, { from: 's-ne', to: 's-ng', port: 'gain' }, { from: 's-ng', to: 'out' }, { from: 's-ng', to: 'send' },
  ] },
  // HEAVY SNARE: a big body and a long tail, on the half-time beat's third beat
  'TECHNO — HEAVY SNARE': { group: 'MUSIC', project: 'pi-nebula', name: 'Heavy snare', kind: 'perc', dur: 0.6, nodes: [
    { id: 's-osc', type: 'osc', name: 'body', wave: 'triangle', freq: 190, freqMod: 90 },
    { id: 's-pit', type: 'env', name: 'pitch', peak: 1, attack: 0.001, decay: 0.06, sustain: 0 },
    { id: 's-tg', type: 'gain', name: 'body vca' },
    { id: 's-te', type: 'env', name: 'body amp', peak: 0.7, attack: 0.001, decay: 0.14, sustain: 0 },
    { id: 's-nz', type: 'noise', name: 'snap', freq: 600, steps: 256, rate: 1, level: 1, loopLen: 0.4 },
    { id: 's-nf', type: 'filter', name: 'snap tone', ftype: 'bandpass', freq: 1700, Q: 0.7 },
    { id: 's-ng', type: 'gain', name: 'snap vca' },
    { id: 's-ne', type: 'env', name: 'snap amp', peak: 0.8, attack: 0.001, decay: 0.26, sustain: 0 },
    { id: 'send', type: 'send', name: 'room', gain: 0.22 },
    { id: 'out', type: 'out', name: 'output', gain: 0.6 },
  ], cables: [
    { from: 's-pit', to: 's-osc', port: 'freq' }, { from: 's-osc', to: 's-tg' }, { from: 's-te', to: 's-tg', port: 'gain' }, { from: 's-tg', to: 'out' },
    { from: 's-nz', to: 's-nf' }, { from: 's-nf', to: 's-ng' }, { from: 's-ne', to: 's-ng', port: 'gain' }, { from: 's-ng', to: 'out' }, { from: 's-ng', to: 'send' },
  ] },
  // CLAP: three quick bursts of band-passed noise and a short tail (three envelopes, each a little later)
  'TECHNO — CLAP': { group: 'MUSIC', project: 'pi-nebula', name: 'Clap', kind: 'perc', dur: 0.4, nodes: [
    { id: 'c-nz', type: 'noise', name: 'hands', freq: 600, steps: 256, rate: 1, level: 1, loopLen: 0.4 },
    { id: 'c-f', type: 'filter', name: 'tone', ftype: 'bandpass', freq: 1300, Q: 1.2 },
    { id: 'c-g', type: 'gain', name: 'vca' },
    { id: 'c-e1', type: 'env', name: 'burst 1', peak: 0.6, attack: 0.001, decay: 0.01, sustain: 0 },
    { id: 'c-e2', type: 'env', name: 'burst 2', peak: 0.6, attack: 0.001, decay: 0.01, sustain: 0, delay: 0.011 },
    { id: 'c-e3', type: 'env', name: 'tail', peak: 0.7, attack: 0.001, decay: 0.16, sustain: 0, delay: 0.022 },
    { id: 'send', type: 'send', name: 'room', gain: 0.2 },
    { id: 'out', type: 'out', name: 'output', gain: 0.55 },
  ], cables: [
    { from: 'c-nz', to: 'c-f' }, { from: 'c-f', to: 'c-g' }, { from: 'c-e1', to: 'c-g', port: 'gain' }, { from: 'c-e2', to: 'c-g', port: 'gain' }, { from: 'c-e3', to: 'c-g', port: 'gain' },
    { from: 'c-g', to: 'out' }, { from: 'c-g', to: 'send' },
  ] },
  // HATS: band-passed noise, a very short envelope (closed) or a longer one (open)
  'TECHNO — HAT': { group: 'MUSIC', project: 'pi-nebula', name: 'Hat', kind: 'perc', dur: 0.2, nodes: [
    { id: 'h-nz', type: 'noise', name: 'hat', freq: 600, steps: 256, rate: 1, level: 1, loopLen: 0.4 },
    { id: 'h-f', type: 'filter', name: 'tone', ftype: 'bandpass', freq: 6800, Q: 0.9 },
    { id: 'h-g', type: 'gain', name: 'vca' },
    { id: 'h-e', type: 'env', name: 'amp', peak: 0.6, attack: 0.001, decay: 0.04, sustain: 0 },
    { id: 'out', type: 'out', name: 'output', gain: 0.9 },
  ], cables: [
    { from: 'h-nz', to: 'h-f' }, { from: 'h-f', to: 'h-g' }, { from: 'h-e', to: 'h-g', port: 'gain' }, { from: 'h-g', to: 'out' },
  ] },
  'TECHNO — OPEN HAT': { group: 'MUSIC', project: 'pi-nebula', name: 'Open hat', kind: 'perc', dur: 0.4, nodes: [
    { id: 'h-nz', type: 'noise', name: 'hat', freq: 600, steps: 256, rate: 1, level: 1, loopLen: 0.4 },
    { id: 'h-f', type: 'filter', name: 'tone', ftype: 'bandpass', freq: 6400, Q: 0.9 },
    { id: 'h-g', type: 'gain', name: 'vca' },
    { id: 'h-e', type: 'env', name: 'amp', peak: 0.5, attack: 0.002, decay: 0.18, sustain: 0 },
    { id: 'out', type: 'out', name: 'output', gain: 0.75 },
  ], cables: [
    { from: 'h-nz', to: 'h-f' }, { from: 'h-f', to: 'h-g' }, { from: 'h-e', to: 'h-g', port: 'gain' }, { from: 'h-g', to: 'out' },
  ] },
  'TECHNO — LOFI HAT': { group: 'MUSIC', project: 'pi-nebula', name: 'Lo-fi hat', kind: 'perc', dur: 0.2, nodes: [
    { id: 'h-nz', type: 'noise', name: 'hat', freq: 600, steps: 256, rate: 1, level: 1, loopLen: 0.4 },
    { id: 'h-f', type: 'filter', name: 'tone', ftype: 'bandpass', freq: 5000, Q: 0.8 },
    { id: 'h-g', type: 'gain', name: 'vca' },
    { id: 'h-e', type: 'env', name: 'amp', peak: 0.6, attack: 0.002, decay: 0.05, sustain: 0 },
    { id: 'out', type: 'out', name: 'output', gain: 0.8 },
  ], cables: [
    { from: 'h-nz', to: 'h-f' }, { from: 'h-f', to: 'h-g' }, { from: 'h-e', to: 'h-g', port: 'gain' }, { from: 'h-g', to: 'out' },
  ] },
  // TOM: a pitched sine drop, for the lo-fi fills
  'TECHNO — TOM': { group: 'MUSIC', project: 'pi-nebula', name: 'Tom', kind: 'perc', dur: 0.5, nodes: [
    { id: 't-osc', type: 'osc', name: 'body', wave: 'sine', freq: 130.81, freqMod: 60 },
    { id: 't-pit', type: 'env', name: 'pitch', peak: 1, attack: 0.001, decay: 0.12, sustain: 0 },
    { id: 't-amp', type: 'env', name: 'amp', peak: 1, attack: 0.003, decay: 0.26, sustain: 0 },
    { id: 't-g', type: 'gain', name: 'vca' },
    { id: 'send', type: 'send', name: 'room', gain: 0.15 },
    { id: 'out', type: 'out', name: 'output', gain: 0.5 },
  ], cables: [
    { from: 't-pit', to: 't-osc', port: 'freq' }, { from: 't-osc', to: 't-g' }, { from: 't-amp', to: 't-g', port: 'gain' }, { from: 't-g', to: 'out' }, { from: 't-g', to: 'send' },
  ] },
  // RISER: the build's hiss, noise through a band-pass that glides up across each note (the notes rise a bar at a
  // time, so the band climbs through the build)
  'TECHNO — RISER': { group: 'MUSIC', project: 'pi-nebula', name: 'Riser', kind: 'perc', dur: 2, nodes: [
    { id: 'r-nz', type: 'noise', name: 'hiss', freq: 600, steps: 256, rate: 1, level: 1, loopLen: 0.6 },
    { id: 'r-f', type: 'filter', name: 'band', ftype: 'bandpass', freq: 400, freqEnd: 650, glide: 1.6, Q: 1.4 },
    { id: 'r-g', type: 'gain', name: 'vca' },
    { id: 'r-e', type: 'env', name: 'amp', peak: 1, attack: 0.08, decay: 0.05, sustain: 0.95, release: 0.08 },
    { id: 'out', type: 'out', name: 'output', gain: 0.22 },
  ], cables: [
    { from: 'r-nz', to: 'r-f' }, { from: 'r-f', to: 'r-g' }, { from: 'r-e', to: 'r-g', port: 'gain' }, { from: 'r-g', to: 'out' },
  ] },

  // ── bass ───────────────────────────────────────────────────────────────────────────────────────────────────────
  // WARM: a sine for the floor and a saw at the same note, low-passed so only its first handful of overtones is left:
  // round and soft, but heard. (It was a sine with a quiet triangle an octave up: as loud as the other basses on a
  // meter and almost nothing on a speaker, since nearly all of it sat under 150 Hz. The game's maker, 2026-11-24: "the
  // warm bass is really quite. you can barely hear it ... Compared to the other bass sounds". Measured alone, a note at
  // C2 and at G1: everything above 150 Hz was 11 to 20 dB under the other basses'; it is now among them, -27 to -28 dB.)
  'TECHNO — WARM BASS': { group: 'MUSIC', project: 'pi-nebula', name: 'Warm bass', kind: 'bass', dur: 1.5, nodes: [
    { id: 'b-osc', type: 'osc', name: 'body', wave: 'sine', freq: 65.406, level: 1 },
    { id: 'b-saw', type: 'osc', name: 'warmth', wave: 'sawtooth', freq: 65.406, level: 1.4 },
    { id: 'b-f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 560, Q: 0.7 },
    { id: 'b-g', type: 'gain', name: 'vca' },
    { id: 'b-e', type: 'env', name: 'amp', peak: 1, attack: 0.012, decay: 0.1, sustain: 0.85, release: 0.12 },
    { id: 'out', type: 'out', name: 'output', gain: 0.17 },
  ], cables: [
    { from: 'b-osc', to: 'b-g' }, { from: 'b-saw', to: 'b-f' }, { from: 'b-f', to: 'b-g' }, { from: 'b-e', to: 'b-g', port: 'gain' }, { from: 'b-g', to: 'out' },
  ] },
  // PULSE: a saw whose filter snaps shut on each note (the off-beat techno bass)
  'TECHNO — PULSE BASS': { group: 'MUSIC', project: 'pi-nebula', name: 'Pulse bass', kind: 'bass', dur: 0.6, nodes: [
    { id: 'b-osc', type: 'osc', name: 'saw', wave: 'sawtooth', freq: 65.406, level: 1 },
    { id: 'b-f', type: 'filter', name: 'snap', ftype: 'lowpass', freq: 1100, freqEnd: 220, glide: 0.16, Q: 3 },
    { id: 'b-g', type: 'gain', name: 'vca' },
    { id: 'b-e', type: 'env', name: 'amp', peak: 1, attack: 0.004, decay: 0.1, sustain: 0.7, release: 0.05 },
    { id: 'out', type: 'out', name: 'output', gain: 0.58 },
  ], cables: [
    { from: 'b-osc', to: 'b-f' }, { from: 'b-f', to: 'b-g' }, { from: 'b-e', to: 'b-g', port: 'gain' }, { from: 'b-g', to: 'out' },
  ] },
  // WOBBLE: the growl. Two saws a little apart through a resonant low-pass whose cutoff a slow sine (the LFO, x520
  // through a MULT) swings up and down: the wobble. A plain sine an octave down holds the floor. The player sets the
  // LFO's speed for each note in time with the beat (its 'w-lfo' freq), so it is written here at 2 a second.
  'TECHNO — WOBBLE BASS': { group: 'MUSIC', project: 'pi-nebula', name: 'Wobble bass', kind: 'bass', dur: 1.5, nodes: [
    { id: 'w-osc', type: 'osc', name: 'growl', wave: 'sawtooth', voices: 2, detune: 9, freq: 65.406, level: 1 },
    { id: 'w-lfo', type: 'osc', name: 'wobble', wave: 'sine', freq: 2, level: 1 },
    { id: 'w-mul', type: 'math', name: 'x520', mul: 520 },
    { id: 'w-f', type: 'filter', name: 'mouth', ftype: 'lowpass', freq: 650, Q: 5 },
    { id: 'w-g', type: 'gain', name: 'growl vca' },
    { id: 'w-sub', type: 'osc', name: 'sub', wave: 'sine', freq: 32.703, level: 1.3 },
    { id: 'w-sg', type: 'gain', name: 'sub vca' },
    { id: 'w-e', type: 'env', name: 'amp', peak: 1, attack: 0.01, decay: 0.05, sustain: 0.9, release: 0.06 },
    { id: 'out', type: 'out', name: 'output', gain: 0.17 },
  ], cables: [
    { from: 'w-lfo', to: 'w-mul' }, { from: 'w-mul', to: 'w-f', port: 'freq' },
    { from: 'w-osc', to: 'w-f' }, { from: 'w-f', to: 'w-g' }, { from: 'w-e', to: 'w-g', port: 'gain' }, { from: 'w-g', to: 'out' },
    { from: 'w-sub', to: 'w-sg' }, { from: 'w-e', to: 'w-sg', port: 'gain' }, { from: 'w-sg', to: 'out' },
  ] },

  // FM LADDER: the plucked bass of slap house, made the way an FM synth makes it. The game's maker, 2026-11-24, of a
  // bass he likes: "some FM ladder thing where there is a chain of FM", with the video's transcript that builds it.
  // Its recipe, step for step:
  //   - FOUR SINE OPERATORS IN A CHAIN, each bending the next one's phase: C (8 times the note) into D (the note) into
  //     E (4 times the note) into F (the note); only F is heard. The video sets each bend to "30": taken here as 1.2
  //     radians, a guess (its synth's scale is not written down anywhere I found).
  //   - THE FADES: F and E share one plucked shape (down to a low hold, a little release); D and C share another, a
  //     sharp start and then the rest falling away, played right through whatever the note's length (two fades added
  //     together: snap + tail).
  //   - A SECOND COPY THROUGH A LOW-PASS that opens at the start of the note and closes again, added to the plain one.
  //   - EVERY OPERATOR A HAIR OFF ITS WHOLE NUMBER (detune, cents), so the tone moves a little as it rings.
  //   - SATURATION, and two pushes as an EQ would make them: the note's own pitch (body) and a high band (bite).
  //   Not done: louder notes brighter (its "velocity"); the lab's sequencer gives a note only a level.
  // HOW THE ENGINE DOES A PHASE BEND: its oscillators take a cable on their pitch, not their phase; a phase bend is a
  // pitch bend by the bender's rate of change, and a bandpass filter far below its own pitch gives exactly that. So
  // between two operators: the bender, its fade, that filter ("to phase"), then the next one's pitch plug. HOW HARD it
  // bends (radians) = the next operator's freqMod / 3669: 4401 is 1.2. Measured against the same four-operator ladder
  // worked out by plain arithmetic: every harmonic within 1.9 dB (most within 1); a held note sits 2 cents under its
  // pitch, which is F's own detune (~/pw/space-math/rigs/fmbass-1). THE KNOBS: the three freqMods (brightness), the
  // fades, the second copy's low-pass (freqPeak), body amount, bite amount, saturation (grit).
  'TECHNO — FM LADDER BASS': { group: 'MUSIC', project: 'pi-nebula', name: 'FM ladder bass', kind: 'bass', dur: 0.45, nodes: [
    { id: 'c', type: 'osc', name: 'C x8', wave: 'sine', freq: 523.248, detune: 3, level: 1 },
    { id: 'c-e', type: 'env', name: 'C snap', peak: 0.6, attack: 0.001, decay: 0.045, sustain: 0 },
    { id: 'c-t', type: 'env', name: 'C tail', peak: 0.4, attack: 0.001, decay: 0.3, sustain: 0 },
    { id: 'c-v', type: 'gain', name: 'C amount', gain: 0 },
    { id: 'c-d', type: 'filter', name: 'C to phase', ftype: 'bandpass', freq: 5000, Q: 0.7071 },
    { id: 'd', type: 'osc', name: 'D x1', wave: 'sine', freq: 65.406, detune: -2, freqMod: 4401, level: 1 },
    { id: 'd-e', type: 'env', name: 'D snap', peak: 0.6, attack: 0.001, decay: 0.045, sustain: 0 },
    { id: 'd-t', type: 'env', name: 'D tail', peak: 0.4, attack: 0.001, decay: 0.3, sustain: 0 },
    { id: 'd-v', type: 'gain', name: 'D amount', gain: 0 },
    { id: 'd-d', type: 'filter', name: 'D to phase', ftype: 'bandpass', freq: 5000, Q: 0.7071 },
    { id: 'e', type: 'osc', name: 'E x4', wave: 'sine', freq: 261.624, detune: 3, freqMod: 4401, level: 1 },
    { id: 'e-e', type: 'env', name: 'E pluck', peak: 1, attack: 0.002, decay: 0.25, sustain: 0.3, release: 0.1 },
    { id: 'e-v', type: 'gain', name: 'E amount', gain: 0 },
    { id: 'e-d', type: 'filter', name: 'E to phase', ftype: 'bandpass', freq: 5000, Q: 0.7071 },
    { id: 'f', type: 'osc', name: 'F (heard)', wave: 'sine', freq: 65.406, detune: -2, freqMod: 4401, level: 1 },
    { id: 'f-e', type: 'env', name: 'F pluck', peak: 1, attack: 0.002, decay: 0.25, sustain: 0.3, release: 0.1 },
    { id: 'f-v', type: 'gain', name: 'F level', gain: 0 },
    { id: 'z', type: 'filter', name: 'second copy, filtered', ftype: 'lowpass', freq: 140, freqPeak: 2400, attack: 0.006, freqEnd: 140, dur: 0.3, Q: 0.8 },
    { id: 'mix', type: 'gain', name: 'both copies', gain: 0.13 },
    { id: 'body-f', type: 'filter', name: 'body', ftype: 'bandpass', freq: 65.406, Q: 1.5 },
    { id: 'body-g', type: 'gain', name: 'body amount', gain: 0.5 },
    { id: 'bite-f', type: 'filter', name: 'bite', ftype: 'bandpass', freq: 2600, Q: 1.5 },
    { id: 'bite-g', type: 'gain', name: 'bite amount', gain: 0.4 },
    { id: 'sat', type: 'shaper', name: 'saturation', grit: 0.3 },
    { id: 'hp', type: 'filter', name: 'no rumble', ftype: 'highpass', freq: 20, Q: 0.7071 },
    { id: 'out', type: 'out', name: 'output', gain: 1.6 },
  ], cables: [
    { from: 'c', to: 'c-v' }, { from: 'c-e', to: 'c-v', port: 'gain' }, { from: 'c-t', to: 'c-v', port: 'gain' }, { from: 'c-v', to: 'c-d' },
    { from: 'c-d', to: 'd', port: 'freq' }, { from: 'd', to: 'd-v' }, { from: 'd-e', to: 'd-v', port: 'gain' }, { from: 'd-t', to: 'd-v', port: 'gain' },
    { from: 'd-v', to: 'd-d' }, { from: 'd-d', to: 'e', port: 'freq' }, { from: 'e', to: 'e-v' }, { from: 'e-e', to: 'e-v', port: 'gain' },
    { from: 'e-v', to: 'e-d' }, { from: 'e-d', to: 'f', port: 'freq' }, { from: 'f', to: 'f-v' }, { from: 'f-e', to: 'f-v', port: 'gain' },
    { from: 'f-v', to: 'mix' }, { from: 'f-v', to: 'z' }, { from: 'z', to: 'mix' }, { from: 'mix', to: 'sat' },
    { from: 'mix', to: 'body-f' }, { from: 'body-f', to: 'body-g' }, { from: 'body-g', to: 'sat' }, { from: 'mix', to: 'bite-f' },
    { from: 'bite-f', to: 'bite-g' }, { from: 'bite-g', to: 'sat' }, { from: 'sat', to: 'hp' }, { from: 'hp', to: 'out' },
  ] },
  // ACID: a square wave through a low-pass that rings (a lot of resonance) and squelches open on each note, as the
  // little silver bass machines of acid house do. Its experiment: how far each note's squelch opens is a stepped
  // random value (a noise at one step every half second, as a sample-and-hold) into the MULT that scales the sweep, so
  // no two notes in a row squelch the same. Grit before the fade. Most of it sits above 150 Hz, where a small speaker
  // plays it, not only under it. Its notes are the FM ladder's (short, round the beat, some an octave up).
  'TECHNO — ACID BASS': { group: 'MUSIC', project: 'pi-nebula', name: 'Acid bass', kind: 'bass', dur: 0.5, nodes: [
    { id: 'a-osc', type: 'osc', name: 'square', wave: 'square', freq: 65.406, level: 1 },
    { id: 'a-f', type: 'filter', name: 'squelch', ftype: 'lowpass', freq: 300, Q: 8 },
    { id: 'a-fe', type: 'env', name: 'squelch fade', peak: 1, attack: 0.003, decay: 0.2, sustain: 0 },
    { id: 'a-rnd', type: 'noise', name: 'random', freq: 2, steps: 1, rate: 1, level: 450, loopLen: 4 },
    { id: 'a-mul', type: 'math', name: 'how far', mul: 950 },
    { id: 'a-g', type: 'gain', name: 'vca' },
    { id: 'a-e', type: 'env', name: 'amp', peak: 1, attack: 0.004, decay: 0.12, sustain: 0.6, release: 0.06 },
    { id: 'a-sat', type: 'shaper', name: 'grit', grit: 0.2 },
    { id: 'out', type: 'out', name: 'output', gain: 1.15 },
  ], cables: [
    { from: 'a-osc', to: 'a-f' }, { from: 'a-fe', to: 'a-mul' }, { from: 'a-rnd', to: 'a-mul', port: 'mul' }, { from: 'a-mul', to: 'a-f', port: 'freq' },
    { from: 'a-f', to: 'a-sat' }, { from: 'a-sat', to: 'a-g' }, { from: 'a-e', to: 'a-g', port: 'gain' }, { from: 'a-g', to: 'out' },
  ] },
  // ── pads (one note of the chord each) ──────────────────────────────────────────────────────────────────────────
  'TECHNO — WARM PAD': { group: 'MUSIC', project: 'pi-nebula', name: 'Warm pad', kind: 'instrument', dur: 4, nodes: [
    { id: 'p-osc', type: 'osc', name: 'saws', wave: 'sawtooth', voices: 2, detune: 7, freq: 261.63, level: 1 },
    { id: 'p-f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 900, Q: 0.6 },
    { id: 'p-g', type: 'gain', name: 'vca' },
    { id: 'p-e', type: 'env', name: 'amp', peak: 1, attack: 0.5, decay: 0.3, sustain: 0.85, release: 0.9 },
    { id: 'send', type: 'send', name: 'room', gain: 0.25 },
    { id: 'out', type: 'out', name: 'output', gain: 0.075 },
  ], cables: [
    { from: 'p-osc', to: 'p-f' }, { from: 'p-f', to: 'p-g' }, { from: 'p-e', to: 'p-g', port: 'gain' }, { from: 'p-g', to: 'out' }, { from: 'p-g', to: 'send' },
  ] },
  'TECHNO — AIRY PAD': { group: 'MUSIC', project: 'pi-nebula', name: 'Airy pad', kind: 'instrument', dur: 4, nodes: [
    { id: 'p-osc', type: 'osc', name: 'triangles', wave: 'triangle', voices: 2, detune: 9, freq: 261.63, level: 1 },
    { id: 'p-f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 2400, Q: 0.6 },
    { id: 'p-g', type: 'gain', name: 'vca' },
    { id: 'p-e', type: 'env', name: 'amp', peak: 1, attack: 0.7, decay: 0.3, sustain: 0.85, release: 1.1 },
    { id: 'send', type: 'send', name: 'room', gain: 0.4 },
    { id: 'out', type: 'out', name: 'output', gain: 0.09 },
  ], cables: [
    { from: 'p-osc', to: 'p-f' }, { from: 'p-f', to: 'p-g' }, { from: 'p-e', to: 'p-g', port: 'gain' }, { from: 'p-g', to: 'out' }, { from: 'p-g', to: 'send' },
  ] },
  'TECHNO — DARK PAD': { group: 'MUSIC', project: 'pi-nebula', name: 'Dark pad', kind: 'instrument', dur: 4, nodes: [
    { id: 'p-osc', type: 'osc', name: 'saws', wave: 'sawtooth', voices: 2, detune: 5, freq: 261.63, level: 1 },
    { id: 'p-f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 480, Q: 0.8 },
    { id: 'p-g', type: 'gain', name: 'vca' },
    { id: 'p-e', type: 'env', name: 'amp', peak: 1, attack: 0.6, decay: 0.3, sustain: 0.85, release: 1 },
    { id: 'send', type: 'send', name: 'room', gain: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.11 },
  ], cables: [
    { from: 'p-osc', to: 'p-f' }, { from: 'p-f', to: 'p-g' }, { from: 'p-e', to: 'p-g', port: 'gain' }, { from: 'p-g', to: 'out' }, { from: 'p-g', to: 'send' },
  ] },
  // GLASS: two FM operators in a chain (the FM ladder's way, its long comment above): a sine at three times the note
  // bending the phase of a sine at the note, which is heard. How hard it bends follows the note's own fade (each chord
  // brightens as it swells in) plus a slow sine (the LFO, a few seconds round) that sways it between nearly plain and
  // glassy while the chord holds. Lean for a pad: three oscillators and one envelope a note. A low-pass takes the top
  // off. Bend at its fullest: about 1.5 radians. (Its "to phase" band-pass is at 2500 Hz, not the bass's 5000: written at
  // C4 with a bender up to 3.5 times the note, and moved up two octaves, it must stay under the top of what a sound can
  // carry. Here a bend of 1 radian is a freqMod of 1784.)
  'TECHNO — GLASS PAD': { group: 'MUSIC', project: 'pi-nebula', name: 'Glass pad', kind: 'instrument', dur: 4, nodes: [
    { id: 'm', type: 'osc', name: 'bender x3', wave: 'sine', freq: 784.89, detune: 4, level: 1 },
    { id: 'm-lfo', type: 'osc', name: 'slow sway', wave: 'sine', freq: 0.23, level: 0.45 },
    { id: 'm-v', type: 'gain', name: 'bend amount', gain: 0 },
    { id: 'm-d', name: 'to phase', type: 'filter', ftype: 'bandpass', freq: 2500, Q: 0.7071 },
    { id: 'p', type: 'osc', name: 'heard x1', wave: 'sine', freq: 261.63, freqMod: 1873, level: 1 },
    { id: 'p-g', type: 'gain', name: 'vca' },
    { id: 'p-e', type: 'env', name: 'amp', peak: 1, attack: 0.6, decay: 0.4, sustain: 0.8, release: 1 },
    { id: 'p-f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 2200, Q: 0.6 },
    { id: 'send', type: 'send', name: 'room', gain: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.098 },
  ], cables: [
    { from: 'm', to: 'm-v' }, { from: 'p-e', to: 'm-v', port: 'gain' }, { from: 'm-lfo', to: 'm-v', port: 'gain' }, { from: 'm-v', to: 'm-d' },
    { from: 'm-d', to: 'p', port: 'freq' }, { from: 'p', to: 'p-g' }, { from: 'p-e', to: 'p-g', port: 'gain' }, { from: 'p-g', to: 'p-f' },
    { from: 'p-f', to: 'out' }, { from: 'p-f', to: 'send' },
  ] },
  // DRIFT: a choir's "ooh" (the wave table PhonemeOoh, cut to its first 11 harmonics), two of it a little apart,
  // through a low-pass with some resonance whose cutoff wanders at random: a stepped random value (a noise at one step
  // every 0.8 s, a sample-and-hold) smoothed by a very low low-pass so it glides rather than jumps, into the cutoff
  // through a MULT. The "ooh" opens and closes a little on its own, never the same twice in a row.
  'TECHNO — DRIFT PAD': { group: 'MUSIC', project: 'pi-nebula', name: 'Drift pad', kind: 'instrument', dur: 4, nodes: [
    { id: 'd-osc', type: 'osc', name: 'ooh', wave: 'custom', waveName: 'PhonemeOoh', harm: { real: [0, -0.37087, 0.28828, -0.45489, 0.06156, 0.04943, -0.01292, 0.12955, -0.04169, -0.01259, -0.00632, 0.00813], imag: [0, 0.04654, 0.25693, 0.01937, -0.4962, 0.01605, -0.06362, 0.02134, -0.00787, -0.02046, 0.00991, 0.00316] }, voices: 2, detune: 7, freq: 261.63, level: 1 },
    { id: 'd-f', type: 'filter', name: 'mouth', ftype: 'lowpass', freq: 1000, Q: 2.2 },
    { id: 'd-rnd', type: 'noise', name: 'wander', freq: 1.25, steps: 1, rate: 1, level: 1, loopLen: 8 },
    { id: 'd-sm', type: 'filter', name: 'glide', ftype: 'lowpass', freq: 3, Q: 0.5 },
    { id: 'd-mul', type: 'math', name: 'x550', mul: 550 },
    { id: 'd-g', type: 'gain', name: 'vca' },
    { id: 'd-e', type: 'env', name: 'amp', peak: 1, attack: 0.8, decay: 0.4, sustain: 0.85, release: 1.1 },
    { id: 'send', type: 'send', name: 'room', gain: 0.35 },
    { id: 'out', type: 'out', name: 'output', gain: 0.112 },
  ], cables: [
    { from: 'd-osc', to: 'd-f' }, { from: 'd-rnd', to: 'd-sm' }, { from: 'd-sm', to: 'd-mul' }, { from: 'd-mul', to: 'd-f', port: 'freq' },
    { from: 'd-f', to: 'd-g' }, { from: 'd-e', to: 'd-g', port: 'gain' }, { from: 'd-g', to: 'out' }, { from: 'd-g', to: 'send' },
  ] },

  // ── leads ──────────────────────────────────────────────────────────────────────────────────────────────────────
  // KEYS: an electric piano: a sine ringing down, a quick soft octave on the strike
  'TECHNO — KEYS': { group: 'MUSIC', project: 'pi-nebula', name: 'Keys', kind: 'instrument', dur: 1.6, nodes: [
    { id: 'k-osc', type: 'osc', name: 'tine', wave: 'sine', freq: 261.63, level: 1 },
    { id: 'k-g', type: 'gain', name: 'vca' },
    { id: 'k-e', type: 'env', name: 'ring', peak: 1, attack: 0.006, decay: 1.3, sustain: 0 },
    { id: 'k-o2', type: 'osc', name: 'strike', wave: 'sine', freq: 523.25, level: 1 },
    { id: 'k-g2', type: 'gain', name: 'strike vca' },
    { id: 'k-e2', type: 'env', name: 'strike', peak: 0.25, attack: 0.003, decay: 0.2, sustain: 0 },
    { id: 'send', type: 'send', name: 'room', gain: 0.25 },
    { id: 'out', type: 'out', name: 'output', gain: 0.5 },
  ], cables: [
    { from: 'k-osc', to: 'k-g' }, { from: 'k-e', to: 'k-g', port: 'gain' }, { from: 'k-g', to: 'out' }, { from: 'k-g', to: 'send' },
    { from: 'k-o2', to: 'k-g2' }, { from: 'k-e2', to: 'k-g2', port: 'gain' }, { from: 'k-g2', to: 'out' },
  ] },
  // SOFT SAW: two saws a little apart, the filter settling darker after the start
  'TECHNO — SOFT SAW': { group: 'MUSIC', project: 'pi-nebula', name: 'Soft saw', kind: 'instrument', dur: 1.5, nodes: [
    { id: 'l-osc', type: 'osc', name: 'saws', wave: 'sawtooth', voices: 2, detune: 6, freq: 261.63, level: 1 },
    { id: 'l-f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 2200, freqEnd: 1300, glide: 0.3, Q: 0.8 },
    { id: 'l-g', type: 'gain', name: 'vca' },
    { id: 'l-e', type: 'env', name: 'amp', peak: 1, attack: 0.02, decay: 0.2, sustain: 0.8, release: 0.15 },
    { id: 'send', type: 'send', name: 'room', gain: 0.25 },
    { id: 'out', type: 'out', name: 'output', gain: 0.14 },
  ], cables: [
    { from: 'l-osc', to: 'l-f' }, { from: 'l-f', to: 'l-g' }, { from: 'l-e', to: 'l-g', port: 'gain' }, { from: 'l-g', to: 'out' }, { from: 'l-g', to: 'send' },
  ] },
  // SQUARE: a mellow square, low-passed
  'TECHNO — SQUARE LEAD': { group: 'MUSIC', project: 'pi-nebula', name: 'Square lead', kind: 'instrument', dur: 1.5, nodes: [
    { id: 'l-osc', type: 'osc', name: 'square', wave: 'square', freq: 261.63, level: 1 },
    { id: 'l-f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 1700, freqEnd: 1000, glide: 0.3, Q: 0.8 },
    { id: 'l-g', type: 'gain', name: 'vca' },
    { id: 'l-e', type: 'env', name: 'amp', peak: 1, attack: 0.02, decay: 0.2, sustain: 0.8, release: 0.15 },
    { id: 'send', type: 'send', name: 'room', gain: 0.25 },
    { id: 'out', type: 'out', name: 'output', gain: 0.12 },
  ], cables: [
    { from: 'l-osc', to: 'l-f' }, { from: 'l-f', to: 'l-g' }, { from: 'l-e', to: 'l-g', port: 'gain' }, { from: 'l-g', to: 'out' }, { from: 'l-g', to: 'send' },
  ] },
  // FM HORN: three FM operators in a chain (the FM ladder's way): A at twice the note bends B at the note, B bends C
  // at the note, which is heard. One swell (its own envelope) sets how hard both bend: up fast at the start of the
  // note and settling lower, the brassy "bwah" FM synths make a horn with. Bends at their fullest: A into B 0.6
  // radians, B into C 1.8 (band-passes at 2500 Hz, as the glass pad's).
  'TECHNO — FM HORN': { group: 'MUSIC', project: 'pi-nebula', name: 'FM horn', kind: 'instrument', dur: 1.5, nodes: [
    { id: 'a', type: 'osc', name: 'A x2', wave: 'sine', freq: 523.26, detune: 3, level: 1 },
    { id: 'a-v', type: 'gain', name: 'A amount', gain: 0 },
    { id: 'a-d', name: 'A to phase', type: 'filter', ftype: 'bandpass', freq: 2500, Q: 0.7071 },
    { id: 'b', type: 'osc', name: 'B x1', wave: 'sine', freq: 261.63, detune: -3, freqMod: 1070, level: 1 },
    { id: 'b-v', type: 'gain', name: 'B amount', gain: 0 },
    { id: 'b-d', name: 'B to phase', type: 'filter', ftype: 'bandpass', freq: 2500, Q: 0.7071 },
    { id: 'sw', type: 'env', name: 'swell', peak: 1, attack: 0.05, decay: 0.3, sustain: 0.55, release: 0.15 },
    { id: 'c', type: 'osc', name: 'C (heard)', wave: 'sine', freq: 261.63, freqMod: 3211, level: 1 },
    { id: 'c-g', type: 'gain', name: 'vca' },
    { id: 'c-e', type: 'env', name: 'amp', peak: 1, attack: 0.03, decay: 0.2, sustain: 0.8, release: 0.15 },
    { id: 'c-f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 3000, Q: 0.6 },
    { id: 'send', type: 'send', name: 'room', gain: 0.22 },
    { id: 'out', type: 'out', name: 'output', gain: 0.16 },
  ], cables: [
    { from: 'a', to: 'a-v' }, { from: 'sw', to: 'a-v', port: 'gain' }, { from: 'a-v', to: 'a-d' }, { from: 'a-d', to: 'b', port: 'freq' },
    { from: 'b', to: 'b-v' }, { from: 'sw', to: 'b-v', port: 'gain' }, { from: 'b-v', to: 'b-d' }, { from: 'b-d', to: 'c', port: 'freq' },
    { from: 'c', to: 'c-g' }, { from: 'c-e', to: 'c-g', port: 'gain' }, { from: 'c-g', to: 'c-f' }, { from: 'c-f', to: 'out' },
    { from: 'c-f', to: 'send' },
  ] },
  // RING: ring modulation. A triangle at the note goes through a VCA whose gain plug gets a sine at twice the note on
  // top of a steady level, so the two multiply: the triangle's own harmonics, and new ones either side of each, all
  // still on the note's harmonics (it stays in tune). How much of the sine gets in is swept by a slow sine (an LFO,
  // about three seconds round), so the tone sways between plain and a hollow, bell-like buzz.
  'TECHNO — RING LEAD': { group: 'MUSIC', project: 'pi-nebula', name: 'Ring lead', kind: 'instrument', dur: 1.5, nodes: [
    { id: 'r-osc', type: 'osc', name: 'triangle', wave: 'triangle', freq: 261.63, level: 1 },
    { id: 'r-mod', type: 'osc', name: 'ring x2', wave: 'sine', freq: 523.26, level: 1 },
    { id: 'r-lfo', type: 'osc', name: 'slow sway', wave: 'sine', freq: 0.35, level: 0.35 },
    { id: 'r-dep', type: 'gain', name: 'ring depth', gain: 0.4 },
    { id: 'r-ring', type: 'gain', name: 'ring', gain: 0.6 },
    { id: 'r-f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 2600, Q: 0.7 },
    { id: 'r-g', type: 'gain', name: 'vca' },
    { id: 'r-e', type: 'env', name: 'amp', peak: 1, attack: 0.015, decay: 0.2, sustain: 0.8, release: 0.15 },
    { id: 'send', type: 'send', name: 'room', gain: 0.22 },
    { id: 'out', type: 'out', name: 'output', gain: 0.21 },
  ], cables: [
    { from: 'r-mod', to: 'r-dep' }, { from: 'r-lfo', to: 'r-dep', port: 'gain' }, { from: 'r-dep', to: 'r-ring', port: 'gain' }, { from: 'r-osc', to: 'r-ring' },
    { from: 'r-ring', to: 'r-f' }, { from: 'r-f', to: 'r-g' }, { from: 'r-e', to: 'r-g', port: 'gain' }, { from: 'r-g', to: 'out' },
    { from: 'r-g', to: 'send' },
  ] },

  // ── melodies ───────────────────────────────────────────────────────────────────────────────────────────────────
  'TECHNO — ARP': { group: 'MUSIC', project: 'pi-nebula', name: 'Arp', kind: 'instrument', dur: 0.6, nodes: [
    { id: 'a-osc', type: 'osc', name: 'pluck', wave: 'triangle', freq: 261.63, level: 1 },
    { id: 'a-f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 2600, Q: 0.7 },
    { id: 'a-g', type: 'gain', name: 'vca' },
    { id: 'a-e', type: 'env', name: 'amp', peak: 1, attack: 0.004, decay: 0.25, sustain: 0 },
    { id: 'send', type: 'send', name: 'room', gain: 0.25 },
    { id: 'out', type: 'out', name: 'output', gain: 0.3 },
  ], cables: [
    { from: 'a-osc', to: 'a-f' }, { from: 'a-f', to: 'a-g' }, { from: 'a-e', to: 'a-g', port: 'gain' }, { from: 'a-g', to: 'out' }, { from: 'a-g', to: 'send' },
  ] },
  'TECHNO — BELLS': { group: 'MUSIC', project: 'pi-nebula', name: 'Bells', kind: 'instrument', dur: 1.6, nodes: [
    { id: 'b-osc', type: 'osc', name: 'bell', wave: 'sine', freq: 261.63, level: 1 },
    { id: 'b-g', type: 'gain', name: 'vca' },
    { id: 'b-e', type: 'env', name: 'ring', peak: 1, attack: 0.004, decay: 1.2, sustain: 0 },
    { id: 'b-o3', type: 'osc', name: 'shimmer', wave: 'sine', freq: 784.89, level: 1 },
    { id: 'b-g3', type: 'gain', name: 'shimmer vca' },
    { id: 'b-e3', type: 'env', name: 'shimmer', peak: 0.15, attack: 0.002, decay: 0.15, sustain: 0 },
    { id: 'send', type: 'send', name: 'room', gain: 0.35 },
    { id: 'out', type: 'out', name: 'output', gain: 0.3 },
  ], cables: [
    { from: 'b-osc', to: 'b-g' }, { from: 'b-e', to: 'b-g', port: 'gain' }, { from: 'b-g', to: 'out' }, { from: 'b-g', to: 'send' },
    { from: 'b-o3', to: 'b-g3' }, { from: 'b-e3', to: 'b-g3', port: 'gain' }, { from: 'b-g3', to: 'out' },
  ] },
  // ECHO PLUCK: a pluck into its own echo (a delay with no dry path); a long envelope on the echo's wet level lets
  // the repeats fade and keeps the note alive until they have. The player sets the echo's time to the beat.
  'TECHNO — ECHO PLUCK': { group: 'MUSIC', project: 'pi-nebula', name: 'Echo pluck', kind: 'instrument', dur: 2, nodes: [
    { id: 'e-osc', type: 'osc', name: 'pluck', wave: 'triangle', freq: 261.63, level: 1 },
    { id: 'e-f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 2000, Q: 0.7 },
    { id: 'e-g', type: 'gain', name: 'vca' },
    { id: 'e-e', type: 'env', name: 'amp', peak: 1, attack: 0.004, decay: 0.25, sustain: 0 },
    { id: 'e-dl', type: 'delay', name: 'echo', time: 0.36, feedback: 0.4, tone: 1800, wet: 0, dry: 0 },
    { id: 'e-we', type: 'env', name: 'echo fade', peak: 0.6, attack: 0.001, decay: 1.6, sustain: 0 },
    { id: 'send', type: 'send', name: 'room', gain: 0.2 },
    { id: 'out', type: 'out', name: 'output', gain: 0.35 },
  ], cables: [
    { from: 'e-osc', to: 'e-f' }, { from: 'e-f', to: 'e-g' }, { from: 'e-e', to: 'e-g', port: 'gain' }, { from: 'e-g', to: 'out' }, { from: 'e-g', to: 'send' },
    { from: 'e-g', to: 'e-dl' }, { from: 'e-we', to: 'e-dl', port: 'wet' }, { from: 'e-dl', to: 'out' },
  ] },
  // CRYSTAL: an FM bell, three operators in a chain (the FM ladder's way): A at the note bends B at three and a half
  // times the note, B bends C at the note, which is heard. Three and a half is not a whole number, so the bends add
  // partials between the note's harmonics: a bell or a glass struck, not a string. The bends die away fast after the
  // strike (their own envelope) and the bell rings on nearly plain. Bends at the strike: A into B 0.5 radians, B into
  // C 1.0 (band-passes at 2500 Hz, as the glass pad's). It plays the echo's few notes a bar.
  'TECHNO — CRYSTAL': { group: 'MUSIC', project: 'pi-nebula', name: 'Crystal', kind: 'instrument', dur: 1.6, nodes: [
    { id: 'a', type: 'osc', name: 'A x1', wave: 'sine', freq: 261.63, detune: 4, level: 1 },
    { id: 'a-v', type: 'gain', name: 'A amount', gain: 0 },
    { id: 'a-d', name: 'A to phase', type: 'filter', ftype: 'bandpass', freq: 2500, Q: 0.7071 },
    { id: 'b', type: 'osc', name: 'B x3.5', wave: 'sine', freq: 915.71, freqMod: 892, level: 1 },
    { id: 'b-v', type: 'gain', name: 'B amount', gain: 0 },
    { id: 'b-d', name: 'B to phase', type: 'filter', ftype: 'bandpass', freq: 2500, Q: 0.7071 },
    { id: 'st', type: 'env', name: 'strike', peak: 1, attack: 0.004, decay: 0.35, sustain: 0 },
    { id: 'c', type: 'osc', name: 'C (heard)', wave: 'sine', freq: 261.63, freqMod: 1784, level: 1 },
    { id: 'c-g', type: 'gain', name: 'vca' },
    { id: 'c-e', type: 'env', name: 'ring', peak: 1, attack: 0.004, decay: 1, sustain: 0 },
    { id: 'send', type: 'send', name: 'room', gain: 0.35 },
    { id: 'out', type: 'out', name: 'output', gain: 0.26 },
  ], cables: [
    { from: 'a', to: 'a-v' }, { from: 'st', to: 'a-v', port: 'gain' }, { from: 'a-v', to: 'a-d' }, { from: 'a-d', to: 'b', port: 'freq' },
    { from: 'b', to: 'b-v' }, { from: 'st', to: 'b-v', port: 'gain' }, { from: 'b-v', to: 'b-d' }, { from: 'b-d', to: 'c', port: 'freq' },
    { from: 'c', to: 'c-g' }, { from: 'c-e', to: 'c-g', port: 'gain' }, { from: 'c-g', to: 'out' }, { from: 'c-g', to: 'send' },
  ] },
  // BLIPS: a short square-wave pluck through a ringing low-pass whose cutoff jumps about at random: a stepped random
  // value (a noise at one step every 1/14 s, a sample-and-hold) into the cutoff through a MULT, each step eased over a
  // few thousandths of a second (a low-pass on the steps) so the jumps never click. A little computer chattering in
  // tune: every blip a different colour. It plays the arp's notes.
  'TECHNO — BLIPS': { group: 'MUSIC', project: 'pi-nebula', name: 'Blips', kind: 'instrument', dur: 0.6, nodes: [
    { id: 'b-osc', type: 'osc', name: 'square', wave: 'square', freq: 261.63, level: 1 },
    { id: 'b-f', type: 'filter', name: 'ringing', ftype: 'lowpass', freq: 900, Q: 4 },
    { id: 'b-rnd', type: 'noise', name: 'random', freq: 14, steps: 1, rate: 1, level: 1, loopLen: 2 },
    { id: 'b-sm', type: 'filter', name: 'ease', ftype: 'lowpass', freq: 60, Q: 0.5 },
    { id: 'b-mul', type: 'math', name: 'x400', mul: 400 },
    { id: 'b-g', type: 'gain', name: 'vca' },
    { id: 'b-e', type: 'env', name: 'amp', peak: 1, attack: 0.003, decay: 0.16, sustain: 0 },
    { id: 'send', type: 'send', name: 'room', gain: 0.25 },
    { id: 'out', type: 'out', name: 'output', gain: 0.24 },
  ], cables: [
    { from: 'b-osc', to: 'b-f' }, { from: 'b-rnd', to: 'b-sm' }, { from: 'b-sm', to: 'b-mul' }, { from: 'b-mul', to: 'b-f', port: 'freq' },
    { from: 'b-f', to: 'b-g' }, { from: 'b-e', to: 'b-g', port: 'gain' }, { from: 'b-g', to: 'out' }, { from: 'b-g', to: 'send' },
  ] },
  // ── random waves (the game's Random button on the Pads, Lead and Melody rows) ───────────────────────────────────
  // The game's maker, 2026-11-24: "I wonder if there could be a random button for the leads, pads, and melody that
  // give you some variation ... I always liked hearing random custom periodic waves". Each of these is a lean patch
  // round one custom-wave oscillator; here it carries an ordinary table of its own (so it plays as it is), and in the
  // game each press of Random puts a new table of overtones in its place (pi-nebula/src/music/patches.js waveTable),
  // its level trimmed to this one's. So tune the shape here (the swell, the hold, the pluck, the level), not the wave.
  // RANDOM PAD: two voices of the wave a little apart, swelling in and holding: the pad's shape (a note is 2
  // oscillators and 1 envelope; a chord is three or four notes). Its table: a soft saw, the first 12 overtones.
  'TECHNO — RANDOM PAD': { group: 'MUSIC', project: 'pi-nebula', name: 'Random pad', kind: 'instrument', dur: 4, nodes: [
    { id: 'r-osc', type: 'osc', name: 'wave', wave: 'custom', waveName: 'Soft saw (12)', harm: { real: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], imag: [0, 1, 0.5, 0.33333, 0.25, 0.2, 0.16667, 0.13578, 0.10147, 0.06792, 0.03887, 0.01711, 0.00413] }, voices: 2, detune: 7, freq: 261.63, level: 1 },
    { id: 'r-g', type: 'gain', name: 'vca' },
    { id: 'r-e', type: 'env', name: 'amp', peak: 1, attack: 0.6, decay: 0.3, sustain: 0.85, release: 1 },
    { id: 'send', type: 'send', name: 'room', gain: 0.3 },
    { id: 'out', type: 'out', name: 'output', gain: 0.09 },
  ], cables: [
    { from: 'r-osc', to: 'r-g' }, { from: 'r-e', to: 'r-g', port: 'gain' }, { from: 'r-g', to: 'out' }, { from: 'r-g', to: 'send' },
  ] },
  // RANDOM LEAD: two voices of the wave a little apart, held as long as the note: the lead's shape. Its table: a soft
  // saw, the first 6 overtones.
  'TECHNO — RANDOM LEAD': { group: 'MUSIC', project: 'pi-nebula', name: 'Random lead', kind: 'instrument', dur: 1.5, nodes: [
    { id: 'r-osc', type: 'osc', name: 'wave', wave: 'custom', waveName: 'Soft saw (6)', harm: { real: [0, 0, 0, 0, 0, 0, 0], imag: [0, 1, 0.5, 0.33333, 0.21339, 0.1, 0.02441] }, voices: 2, detune: 6, freq: 261.63, level: 1 },
    { id: 'r-g', type: 'gain', name: 'vca' },
    { id: 'r-e', type: 'env', name: 'amp', peak: 1, attack: 0.02, decay: 0.2, sustain: 0.8, release: 0.15 },
    { id: 'send', type: 'send', name: 'room', gain: 0.25 },
    { id: 'out', type: 'out', name: 'output', gain: 0.135 },
  ], cables: [
    { from: 'r-osc', to: 'r-g' }, { from: 'r-e', to: 'r-g', port: 'gain' }, { from: 'r-g', to: 'out' }, { from: 'r-g', to: 'send' },
  ] },
  // RANDOM MELODY: one voice of the wave, plucked (a quick start and a short fall, nothing held): the melody's shape.
  // Its table: a soft square (the odd overtones), the first 6.
  'TECHNO — RANDOM MELODY': { group: 'MUSIC', project: 'pi-nebula', name: 'Random melody', kind: 'instrument', dur: 0.6, nodes: [
    { id: 'r-osc', type: 'osc', name: 'wave', wave: 'custom', waveName: 'Soft square (6)', harm: { real: [0, 0, 0, 0, 0, 0, 0], imag: [0, 1, 0, 0.33333, 0, 0.1, 0] }, freq: 261.63, level: 1 },
    { id: 'r-g', type: 'gain', name: 'vca' },
    { id: 'r-e', type: 'env', name: 'amp', peak: 1, attack: 0.004, decay: 0.28, sustain: 0 },
    { id: 'send', type: 'send', name: 'room', gain: 0.25 },
    { id: 'out', type: 'out', name: 'output', gain: 0.2 },
  ], cables: [
    { from: 'r-osc', to: 'r-g' }, { from: 'r-e', to: 'r-g', port: 'gain' }, { from: 'r-g', to: 'out' }, { from: 'r-g', to: 'send' },
  ] },
  // ════════════════════════════════════════════════════════════════════════════════
  //  PI NEBULA — THE SHIPS' ENGINES (2026-11-27). The game's maker: "For engine noises. We could use something
  //  that sounds like the lurcher engine (but maybe softer)". Each take is a copy of RMRF's 'LURCHER — ENGINE'
  //  (sounds/rmrf.js), changed, so tuning one never changes the other. Its shape is kept: ONE number, RPMs (0 idle
  //  .. 1 full), that the pitch, the pulse and the brightness all follow; the game moves only that number
  //  (handle.setValue('rpm', v)). No envelope: an engine drones until the game stops it. The five takes are at the
  //  same loudness at a middle RPMs (0.4), half the Lurcher's (-6 dB); they differ in what "softer" leans on:
  //    A  the Lurcher's own sound, only quieter
  //    B  rounder: a triangle wave in place of the square, the tone filter lower (the buzz taken off)
  //    C  a gentler, slower throb: the pulse about half as quick, and it never drops out (0.3 to 0.9, where the
  //       Lurcher's chops right through)
  //  A, B and C are nearly all below 300 Hz, lower than a phone's own speaker plays. So:
  //    D  the Lurcher's sound made quieter but brighter and buzzier: its tone filter opened (900 -> 1600 Hz) and its
  //       lowest hum thinned (a highpass at 140 Hz), so its upper tones carry it on a phone's speaker; less soft in tone
  //       than A (the middle of its sound about 275 Hz at idle against A's 97), the Lurcher's deep chop through it
  //    E  between A and D: quieter than the Lurcher with a gentler throb that never drops out (C's shallower chop), but
  //       brighter in tone than A (its tone filter opened as far as a phone needs, 500 -> 900 Hz, its lowest hum thinned
  //       a little by a highpass at 120 Hz), so a phone can still play it; less buzzy than D (the middle of its sound
  //       about 200 Hz at idle, against A's 97 and D's 275)
  // ════════════════════════════════════════════════════════════════════════════════
  'SHIP — ENGINE A': { group: 'SHIPS', project: 'pi-nebula', name: 'Engine A (quieter)', kind: 'engine', dur: 3, nodes: [
    { id: 'rpm', type: 'value', name: 'RPMs', value: 0, delay: 0 },
    { id: 'osc', type: 'osc', name: 'servo', wave: 'square', freq: 70, freqMod: 1, voices: 2, detune: 6 },
    { id: 'am', type: 'gain', name: 'pulse', gain: 0.4 },
    { id: 'lfo', type: 'osc', name: 'pulse', wave: 'sine', freq: 20.5, freqMod: 1, level: 0.6 },
    { id: 'f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 300, Q: 1 },
    { id: 'g', type: 'gain', name: 'servo', gain: 0.36 },
    { id: 'r-pit', type: 'math', name: 'rev→pitch', mul: 80 },     // 70→150 Hz
    { id: 'r-am', type: 'math', name: 'rev→pulse', mul: 26.5 },    // 20.5→47 a second
    { id: 'r-cut', type: 'math', name: 'rev→bright', mul: 300 },   // 300→600 Hz
    { id: 'out', type: 'out', name: 'output', gain: 0.425 },
  ], cables: [
    { from: 'rpm', to: 'r-pit' }, { from: 'r-pit', to: 'osc', port: 'freq' },
    { from: 'rpm', to: 'r-am' }, { from: 'r-am', to: 'lfo', port: 'freq' },
    { from: 'rpm', to: 'r-cut' }, { from: 'r-cut', to: 'f', port: 'freq' },
    { from: 'osc', to: 'am' }, { from: 'lfo', to: 'am', port: 'gain' }, { from: 'am', to: 'f' }, { from: 'f', to: 'g' }, { from: 'g', to: 'out' },
  ] },
  'SHIP — ENGINE B': { group: 'SHIPS', project: 'pi-nebula', name: 'Engine B (rounder)', kind: 'engine', dur: 3, nodes: [
    { id: 'rpm', type: 'value', name: 'RPMs', value: 0, delay: 0 },
    { id: 'osc', type: 'osc', name: 'servo', wave: 'triangle', freq: 70, freqMod: 1, voices: 2, detune: 6 },
    { id: 'am', type: 'gain', name: 'pulse', gain: 0.4 },
    { id: 'lfo', type: 'osc', name: 'pulse', wave: 'sine', freq: 20.5, freqMod: 1, level: 0.6 },
    { id: 'f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 240, Q: 0.7 },
    { id: 'g', type: 'gain', name: 'servo', gain: 0.36 },
    { id: 'r-pit', type: 'math', name: 'rev→pitch', mul: 80 },     // 70→150 Hz
    { id: 'r-am', type: 'math', name: 'rev→pulse', mul: 26.5 },    // 20.5→47 a second
    { id: 'r-cut', type: 'math', name: 'rev→bright', mul: 200 },   // 240→440 Hz
    { id: 'out', type: 'out', name: 'output', gain: 0.595 },
  ], cables: [
    { from: 'rpm', to: 'r-pit' }, { from: 'r-pit', to: 'osc', port: 'freq' },
    { from: 'rpm', to: 'r-am' }, { from: 'r-am', to: 'lfo', port: 'freq' },
    { from: 'rpm', to: 'r-cut' }, { from: 'r-cut', to: 'f', port: 'freq' },
    { from: 'osc', to: 'am' }, { from: 'lfo', to: 'am', port: 'gain' }, { from: 'am', to: 'f' }, { from: 'f', to: 'g' }, { from: 'g', to: 'out' },
  ] },
  'SHIP — ENGINE C': { group: 'SHIPS', project: 'pi-nebula', name: 'Engine C (gentler, slower throb)', kind: 'engine', dur: 3, nodes: [
    { id: 'rpm', type: 'value', name: 'RPMs', value: 0, delay: 0 },
    { id: 'osc', type: 'osc', name: 'servo', wave: 'square', freq: 70, freqMod: 1, voices: 2, detune: 6 },
    { id: 'am', type: 'gain', name: 'pulse', gain: 0.6 },
    { id: 'lfo', type: 'osc', name: 'pulse', wave: 'sine', freq: 10, freqMod: 1, level: 0.3 },
    { id: 'f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 300, Q: 1 },
    { id: 'g', type: 'gain', name: 'servo', gain: 0.36 },
    { id: 'r-pit', type: 'math', name: 'rev→pitch', mul: 80 },     // 70→150 Hz
    { id: 'r-am', type: 'math', name: 'rev→pulse', mul: 13 },      // 10→23 a second
    { id: 'r-cut', type: 'math', name: 'rev→bright', mul: 300 },   // 300→600 Hz
    { id: 'out', type: 'out', name: 'output', gain: 0.39 },
  ], cables: [
    { from: 'rpm', to: 'r-pit' }, { from: 'r-pit', to: 'osc', port: 'freq' },
    { from: 'rpm', to: 'r-am' }, { from: 'r-am', to: 'lfo', port: 'freq' },
    { from: 'rpm', to: 'r-cut' }, { from: 'r-cut', to: 'f', port: 'freq' },
    { from: 'osc', to: 'am' }, { from: 'lfo', to: 'am', port: 'gain' }, { from: 'am', to: 'f' }, { from: 'f', to: 'g' }, { from: 'g', to: 'out' },
  ] },

  'SHIP — ENGINE D': { group: 'SHIPS', project: 'pi-nebula', name: 'Engine D (brighter, for a phone)', kind: 'engine', dur: 3, nodes: [
    { id: 'rpm', type: 'value', name: 'RPMs', value: 0, delay: 0 },
    { id: 'osc', type: 'osc', name: 'servo', wave: 'square', freq: 70, freqMod: 1, voices: 2, detune: 6 },
    { id: 'am', type: 'gain', name: 'pulse', gain: 0.4 },
    { id: 'lfo', type: 'osc', name: 'pulse', wave: 'sine', freq: 20.5, freqMod: 1, level: 0.6 },
    { id: 'f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 900, Q: 0.8 },
    { id: 'hp', type: 'filter', name: 'thin', ftype: 'highpass', freq: 140, Q: 0.7 },
    { id: 'g', type: 'gain', name: 'servo', gain: 0.36 },
    { id: 'r-pit', type: 'math', name: 'rev→pitch', mul: 80 },     // 70→150 Hz
    { id: 'r-am', type: 'math', name: 'rev→pulse', mul: 26.5 },    // 20.5→47 a second
    { id: 'r-cut', type: 'math', name: 'rev→bright', mul: 700 },   // 900→1600 Hz
    { id: 'out', type: 'out', name: 'output', gain: 0.555 },
  ], cables: [
    { from: 'rpm', to: 'r-pit' }, { from: 'r-pit', to: 'osc', port: 'freq' },
    { from: 'rpm', to: 'r-am' }, { from: 'r-am', to: 'lfo', port: 'freq' },
    { from: 'rpm', to: 'r-cut' }, { from: 'r-cut', to: 'f', port: 'freq' },
    { from: 'osc', to: 'am' }, { from: 'lfo', to: 'am', port: 'gain' }, { from: 'am', to: 'f' }, { from: 'f', to: 'hp' }, { from: 'hp', to: 'g' }, { from: 'g', to: 'out' },
  ] },

  'SHIP — ENGINE E': { group: 'SHIPS', project: 'pi-nebula', name: 'Engine E (between A and D, for a phone)', kind: 'engine', dur: 3, nodes: [
    { id: 'rpm', type: 'value', name: 'RPMs', value: 0, delay: 0 },
    { id: 'osc', type: 'osc', name: 'servo', wave: 'square', freq: 70, freqMod: 1, voices: 2, detune: 6 },
    { id: 'am', type: 'gain', name: 'pulse', gain: 0.6 },
    { id: 'lfo', type: 'osc', name: 'pulse', wave: 'sine', freq: 20.5, freqMod: 1, level: 0.3 },
    { id: 'f', type: 'filter', name: 'tone', ftype: 'lowpass', freq: 500, Q: 0.7 },
    { id: 'hp', type: 'filter', name: 'thin', ftype: 'highpass', freq: 120, Q: 0.7 },
    { id: 'g', type: 'gain', name: 'servo', gain: 0.36 },
    { id: 'r-pit', type: 'math', name: 'rev→pitch', mul: 80 },     // 70→150 Hz
    { id: 'r-am', type: 'math', name: 'rev→pulse', mul: 26.5 },    // 20.5→47 a second
    { id: 'r-cut', type: 'math', name: 'rev→bright', mul: 400 },   // 500→900 Hz
    { id: 'out', type: 'out', name: 'output', gain: 0.441 },
  ], cables: [
    { from: 'rpm', to: 'r-pit' }, { from: 'r-pit', to: 'osc', port: 'freq' },
    { from: 'rpm', to: 'r-am' }, { from: 'r-am', to: 'lfo', port: 'freq' },
    { from: 'rpm', to: 'r-cut' }, { from: 'r-cut', to: 'f', port: 'freq' },
    { from: 'osc', to: 'am' }, { from: 'lfo', to: 'am', port: 'gain' }, { from: 'am', to: 'f' }, { from: 'f', to: 'hp' }, { from: 'hp', to: 'g' }, { from: 'g', to: 'out' },
  ] },

  // ════════════════════════════════════════════════════════════════════════════════
  //  PI NEBULA — THE JUMP AND THE CHIME (2026-11-27)
  //  THE JUMP is the wormhole's own four moments (the game's src/wormplan.js JUMP): the tear opens (0.9 s) and comes
  //  over the ship (0.65 s): TEAR, 1.55 s, a crack (noise) and a rising rush; the colours all round, for as long as
  //  the place ahead takes to be made (0.9 s at least): TUNNEL, a rush that drones until the game stops it; the far
  //  end opens (1.0 s): OPEN, the rush falling away and a soft thump (noise) as the place is there.
  //  THE CHIME, for a right answer: short and bright, two takes.
  // ════════════════════════════════════════════════════════════════════════════════
  'JUMP — TEAR': { group: 'EFFECTS', project: 'pi-nebula', name: 'Jump: the tear', kind: 'perc', dur: 1.6, nodes: [
    { id: 'c-nz', type: 'noise', name: 'crack', freq: 600, steps: 256, rate: 1, level: 1 },
    { id: 'c-f', type: 'filter', name: 'crack', ftype: 'bandpass', freq: 1600, Q: 0.8 },
    { id: 'c-g', type: 'gain', name: 'vca' },
    { id: 'c-e', type: 'env', name: 'crack', peak: 1, attack: 0.001, decay: 0.09, sustain: 0 },
    { id: 'w-nz', type: 'noise', name: 'rush', freq: 600, steps: 256, rate: 1, level: 1 },
    { id: 'w-f', type: 'filter', name: 'rush', ftype: 'bandpass', freq: 260, freqEnd: 2200, glide: 1.55, Q: 1.2 },
    { id: 'w-g', type: 'gain', name: 'vca' },
    { id: 'w-e', type: 'env', name: 'rush', peak: 0.9, attack: 1.55, decay: 0.12, sustain: 0 },
    { id: 'h-osc', type: 'osc', name: 'swell', wave: 'sine', freq: 48, freqMod: 50 },
    { id: 'h-p', type: 'env', name: 'swell pitch', peak: 1, attack: 1.55, decay: 0.1, sustain: 0, attackCurve: 'lin' },
    { id: 'h-g', type: 'gain', name: 'vca' },
    { id: 'h-e', type: 'env', name: 'swell', peak: 0.5, attack: 1.45, decay: 0.2, sustain: 0 },
    { id: 'out', type: 'out', name: 'output', gain: 0.5 },
  ], cables: [
    { from: 'c-nz', to: 'c-f' }, { from: 'c-f', to: 'c-g' }, { from: 'c-e', to: 'c-g', port: 'gain' }, { from: 'c-g', to: 'out' },
    { from: 'w-nz', to: 'w-f' }, { from: 'w-f', to: 'w-g' }, { from: 'w-e', to: 'w-g', port: 'gain' }, { from: 'w-g', to: 'out' },
    { from: 'h-p', to: 'h-osc', port: 'freq' }, { from: 'h-osc', to: 'h-g' }, { from: 'h-e', to: 'h-g', port: 'gain' }, { from: 'h-g', to: 'out' },
  ] },
  'JUMP — TUNNEL': { group: 'EFFECTS', project: 'pi-nebula', name: 'Jump: the colours', kind: 'engine', dur: 3, nodes: [
    { id: 'w-nz', type: 'noise', name: 'rush', freq: 600, steps: 256, rate: 1, level: 1 },
    { id: 'w-f', type: 'filter', name: 'rush', ftype: 'bandpass', freq: 1100, Q: 0.9 },
    { id: 'w-lfo', type: 'osc', name: 'swirl', wave: 'sine', freq: 0.45, level: 500 },
    { id: 'w-g', type: 'gain', name: 'rush', gain: 0.32 },
    { id: 'h-osc', type: 'osc', name: 'hum', wave: 'sine', freq: 98, voices: 2, detune: 9 },
    { id: 'h-am', type: 'gain', name: 'hum', gain: 0.22 },
    { id: 'h-lfo', type: 'osc', name: 'hum throb', wave: 'sine', freq: 0.9, level: 0.08 },
    { id: 'out', type: 'out', name: 'output', gain: 0.3 },
  ], cables: [
    { from: 'w-nz', to: 'w-f' }, { from: 'w-lfo', to: 'w-f', port: 'freq' }, { from: 'w-f', to: 'w-g' }, { from: 'w-g', to: 'out' },
    { from: 'h-osc', to: 'h-am' }, { from: 'h-lfo', to: 'h-am', port: 'gain' }, { from: 'h-am', to: 'out' },
  ] },
  'JUMP — OPEN': { group: 'EFFECTS', project: 'pi-nebula', name: 'Jump: the far end opens', kind: 'perc', dur: 1.2, nodes: [
    { id: 'w-nz', type: 'noise', name: 'rush', freq: 600, steps: 256, rate: 1, level: 1 },
    { id: 'w-f', type: 'filter', name: 'rush', ftype: 'bandpass', freq: 2000, freqEnd: 240, glide: 1.0, Q: 1.1 },
    { id: 'w-g', type: 'gain', name: 'vca' },
    { id: 'w-e', type: 'env', name: 'rush', peak: 0.8, attack: 0.04, decay: 1.0, sustain: 0 },
    { id: 't-nz', type: 'noise', name: 'thump', freq: 600, steps: 256, rate: 1, level: 1 },
    { id: 't-f', type: 'filter', name: 'thump', ftype: 'lowpass', freq: 180, Q: 0.8 },
    { id: 't-g', type: 'gain', name: 'vca' },
    { id: 't-e', type: 'env', name: 'thump', peak: 1.6, attack: 0.003, decay: 0.28, sustain: 0, delay: 0.85 },
    { id: 'out', type: 'out', name: 'output', gain: 0.5 },
  ], cables: [
    { from: 'w-nz', to: 'w-f' }, { from: 'w-f', to: 'w-g' }, { from: 'w-e', to: 'w-g', port: 'gain' }, { from: 'w-g', to: 'out' },
    { from: 't-nz', to: 't-f' }, { from: 't-f', to: 't-g' }, { from: 't-e', to: 't-g', port: 'gain' }, { from: 't-g', to: 'out' },
  ] },
  // CHIME A: two notes going up, C6 then G6 a tenth of a second later (triangle waves: bright, not glassy)
  'CHIME — RIGHT A': { group: 'EFFECTS', project: 'pi-nebula', name: 'Chime A (two notes up)', kind: 'perc', dur: 0.7, nodes: [
    { id: 'a-osc', type: 'osc', name: 'first', wave: 'triangle', freq: 1046.5 },
    { id: 'a-g', type: 'gain', name: 'vca' },
    { id: 'a-e', type: 'env', name: 'first', peak: 1, attack: 0.004, decay: 0.32, sustain: 0 },
    { id: 'b-osc', type: 'osc', name: 'second', wave: 'triangle', freq: 1568 },
    { id: 'b-g', type: 'gain', name: 'vca' },
    { id: 'b-e', type: 'env', name: 'second', peak: 1, attack: 0.004, decay: 0.45, sustain: 0, delay: 0.1 },
    { id: 'out', type: 'out', name: 'output', gain: 0.3 },
  ], cables: [
    { from: 'a-osc', to: 'a-g' }, { from: 'a-e', to: 'a-g', port: 'gain' }, { from: 'a-g', to: 'out' },
    { from: 'b-osc', to: 'b-g' }, { from: 'b-e', to: 'b-g', port: 'gain' }, { from: 'b-g', to: 'out' },
  ] },
  // CHIME B: one bright ding, E6 with two quicker overtones over it (a small bell)
  'CHIME — RIGHT B': { group: 'EFFECTS', project: 'pi-nebula', name: 'Chime B (one ding)', kind: 'perc', dur: 0.8, nodes: [
    { id: 'a-osc', type: 'osc', name: 'note', wave: 'sine', freq: 1318.5 },
    { id: 'a-g', type: 'gain', name: 'vca' },
    { id: 'a-e', type: 'env', name: 'note', peak: 1, attack: 0.003, decay: 0.6, sustain: 0 },
    { id: 'b-osc', type: 'osc', name: 'octave', wave: 'sine', freq: 2637 },
    { id: 'b-g', type: 'gain', name: 'vca' },
    { id: 'b-e', type: 'env', name: 'octave', peak: 0.35, attack: 0.002, decay: 0.3, sustain: 0 },
    { id: 'c-osc', type: 'osc', name: 'shine', wave: 'sine', freq: 3955 },
    { id: 'c-g', type: 'gain', name: 'vca' },
    { id: 'c-e', type: 'env', name: 'shine', peak: 0.18, attack: 0.002, decay: 0.12, sustain: 0 },
    { id: 'out', type: 'out', name: 'output', gain: 0.35 },
  ], cables: [
    { from: 'a-osc', to: 'a-g' }, { from: 'a-e', to: 'a-g', port: 'gain' }, { from: 'a-g', to: 'out' },
    { from: 'b-osc', to: 'b-g' }, { from: 'b-e', to: 'b-g', port: 'gain' }, { from: 'b-g', to: 'out' },
    { from: 'c-osc', to: 'c-g' }, { from: 'c-e', to: 'c-g', port: 'gain' }, { from: 'c-g', to: 'out' },
  ] },
  // ════════════════════════════════════════════════════════════════════════════════
  //  PI NEBULA — THE DOORS, THE RAMPS AND LIFTS (2026-12-01). The game's maker: "we should have door noises for the
  //  station and ships. Like a "chhhuuhhh" like you hear in Star Wars (like it's air powered or something). Or there
  //  could be a servo motor but with a low filter so it's not too annoying. I think we talked about using the elevator
  //  sound from RMRF too." Three takes of a door, each its own patch, to compare by ear on the same door:
  //    AIR       the game plays this one: a short air-powered "chhhuuhhh", filtered noise and nothing else: a quick
  //              "ch" as the valve lets go, then a swell and a fall, its band sliding down from a hiss to a breath
  //    SERVO     a servo motor, its whine rising as it starts, holding, falling as it stops, a little gear grind
  //              under it, all through a low filter (nothing above about 650 Hz) so it is not too annoying
  //    ELEVATOR  RMRF's own 'ELEVATOR — SERVO' (sounds/rmrf.js: its two detuned triangles and the one envelope that
  //              swells their pitch), through the same low filter, its swell quickened to a door's time (0.6 s, from
  //              the lift's 1.4) and ended with the door
  //  And the ramps, the Explorer's airstair, the Miner's belly lift and the station's lift as they move. ROUND TWO (the
  //  game's maker, 2026-12-02: "I like the 2nd door sound of the servo motor also. I think it makes sense for the ramps
  //  to make the servo motor sound, and the doors to make the "chhuuhh" sound. The 3rd sound ... I can't even hear it
  //  it all"): LIFT — SERVO is the door take B's servo motor, the same whine, grind and low filter, held for as long as
  //  the game keeps it (it spins up as the thing starts to move, runs while it moves, and spins down as the game stops it
  //  on arrival; `dur` 30 is only its last guard). LIFT — ELEVATOR, RMRF's elevator through the low filter (round one's
  //  ramps and lifts), is kept here to compare; the game no longer plays it.
  // ════════════════════════════════════════════════════════════════════════════════
  'DOOR — AIR': { group: 'DOORS', project: 'pi-nebula', name: 'Door: air (chhhuuhhh)', kind: 'perc', dur: 0.8, nodes: [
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
  'DOOR — SERVO': { group: 'DOORS', project: 'pi-nebula', name: 'Door: servo motor (low filter)', kind: 'perc', dur: 0.8, nodes: [
    { id: 'm-osc', type: 'osc', name: 'motor whine', wave: 'sawtooth', freq: 140, freqMod: 160, voices: 2, detune: 12 },
    { id: 'spin', type: 'env', name: 'spin up', peak: 1, attack: 0.15, attackCurve: 'lin', decay: 0.002, sustain: 1, hold: 0.45, release: 0.15 },
    { id: 'grind', type: 'noise', name: 'gear grind', freq: 70, steps: 6, loopLen: 1, rate: 1, level: 0.3 },
    { id: 'm-g', type: 'gain', name: 'motor', gain: 0 },
    { id: 'm-e', type: 'env', name: 'loudness', peak: 0.9, attack: 0.08, attackCurve: 'lin', decay: 0.002, sustain: 1, hold: 0.5, release: 0.12 },
    { id: 'low', type: 'filter', name: 'low filter', ftype: 'lowpass', freq: 650, Q: 0.7 },
    { id: 'out', type: 'out', name: 'output', gain: 0.088 },
  ], cables: [
    { from: 'spin', to: 'm-osc', port: 'freq' }, { from: 'm-osc', to: 'm-g' }, { from: 'grind', to: 'm-g' }, { from: 'm-e', to: 'm-g', port: 'gain' },
    { from: 'm-g', to: 'low' }, { from: 'low', to: 'out' },
  ] },
  'DOOR — ELEVATOR': { group: 'DOORS', project: 'pi-nebula', name: 'Door: RMRF elevator (low filter)', kind: 'mech', dur: 0.9, nodes: [
    { id: 'whine', type: 'osc', name: 'servo whine', wave: 'triangle', freq: 100, freqMod: 1643.5, voices: 2, detune: 40 },
    { id: 'whine-g', type: 'gain', name: 'whine', gain: 0.15 },
    { id: 'env3', type: 'env', name: 'ride', peak: 0.01, attack: 0.6, decay: 0.002, sustain: 1, hold: 0.05, release: 0.15, attackCurve: 'exp' },
    { id: 'low', type: 'filter', name: 'low filter', ftype: 'lowpass', freq: 650, Q: 0.7 },
    { id: 'out', type: 'out', name: 'output', gain: 0.425 },
  ], cables: [
    { from: 'env3', to: 'whine', port: 'freq' }, { from: 'env3', to: 'whine-g', port: 'gain' },
    { from: 'whine', to: 'whine-g' }, { from: 'whine-g', to: 'low' }, { from: 'low', to: 'out' },
  ] },
  'LIFT — ELEVATOR': { group: 'DOORS', project: 'pi-nebula', name: 'Ramps and lifts: RMRF elevator (round one, not played)', kind: 'mech', dur: 30, nodes: [
    { id: 'whine', type: 'osc', name: 'servo whine', wave: 'triangle', freq: 100, freqMod: 1643.5, voices: 2, detune: 40 },
    { id: 'whine-g', type: 'gain', name: 'whine', gain: 0.15 },
    { id: 'env3', type: 'env', name: 'ride', peak: 0.01, attack: 1.4, decay: 0.002, sustain: 1, hold: 0, release: 0.464, attackCurve: 'exp' },
    { id: 'low', type: 'filter', name: 'low filter', ftype: 'lowpass', freq: 650, Q: 0.7 },
    { id: 'out', type: 'out', name: 'output', gain: 1.6 },
  ], cables: [
    { from: 'env3', to: 'whine', port: 'freq' }, { from: 'env3', to: 'whine-g', port: 'gain' },
    { from: 'whine', to: 'whine-g' }, { from: 'whine-g', to: 'low' }, { from: 'low', to: 'out' },
  ] },
  'LIFT — SERVO': { group: 'DOORS', project: 'pi-nebula', name: 'Ramps and lifts: servo motor (low filter)', kind: 'mech', dur: 30, nodes: [
    { id: 'm-osc', type: 'osc', name: 'motor whine', wave: 'sawtooth', freq: 140, freqMod: 160, voices: 2, detune: 12 },
    { id: 'spin', type: 'env', name: 'spin up', peak: 1, attack: 0.25, attackCurve: 'lin', decay: 0.002, sustain: 1, release: 0.3 },
    { id: 'grind', type: 'noise', name: 'gear grind', freq: 70, steps: 6, loopLen: 1, rate: 1, level: 0.3 },
    { id: 'm-g', type: 'gain', name: 'motor', gain: 0 },
    { id: 'm-e', type: 'env', name: 'loudness', peak: 0.9, attack: 0.12, attackCurve: 'lin', decay: 0.002, sustain: 1, release: 0.25 },
    { id: 'low', type: 'filter', name: 'low filter', ftype: 'lowpass', freq: 650, Q: 0.7 },
    { id: 'out', type: 'out', name: 'output', gain: 0.088 },
  ], cables: [
    { from: 'spin', to: 'm-osc', port: 'freq' }, { from: 'm-osc', to: 'm-g' }, { from: 'grind', to: 'm-g' }, { from: 'm-e', to: 'm-g', port: 'gain' },
    { from: 'm-g', to: 'low' }, { from: 'low', to: 'out' },
  ] },
  // ════════════════════════════════════════════════════════════════════════════════
  //  PI NEBULA — FOOTSTEPS (2026-12-01). The game's maker: "some footstep noises might be good too", and of the moon:
  //  "Yeah a muffled thud for the moon." One step each, noise bursts filtered by what is underfoot (no tones: "impact
  //  sounds: noise, not tones"), a heel and then the rest of the foot a few hundredths of a second after it. Each has
  //  one knob, `tone` (-1 .. 1, 0 as written), that moves its filters' middles a little up or down: the game turns it a
  //  touch for every step, so no two steps are quite the same.
  //    METAL   the station's and the ships' decks, gratings and ramps: a dull knock and a little of the plate's ring, all
  //            through a muffling low filter (round two, the game's maker: "the metal one is too high-pitched. It needs to
  //            be more muffled": its knock an octave lower, 650 Hz from 1300, its ring 1400 Hz from 3100 and a quarter as
  //            loud, nothing much over 1.5 kHz: the middle of its sound about 750 Hz, was 2500; and 3 dB softer than it
  //            was, softer still to the ear with its sound lower)
  //    SAND    soft and crunchy, a grainy hiss over a soft thump
  //    DIRT    a dull thump, a short knock, a little grit
  //            (both, polish 1, the game's maker: "Now the ones on dirt seem too loud. A Low filter might help them a bit
  //            too": through a muffling low filter, 1.7 kHz, the grit and the hiss mostly gone (the middle of the dirt's
  //            sound about 210 Hz, was 1.6 kHz; the sand's 1.5 kHz, was 3.6 kHz), and about 5.5 dB softer than they were
  //            (dirt -36.6 dB at its loudest, was -31.0; sand -34.9, was -29.5; the metal step about -32.3, as it is)
  //    MUD     the dry beds' cracked mud: a dry, crisp crackle over a thump
  //    GRASS   a swish of blades brushed aside over a soft thump
  //            (both, polish 2, the game's maker: "B: Cracked mud and grass the same way: softer and muffled", as dirt
  //            and sand were in polish 1: through the same muffling low filter, 1.7 kHz, and about 5.5 dB softer than
  //            they were (mud -38 dB at its loudest, was -32.5; grass -37, was -31.4); the middle of the mud's sound
  //            about 1.45 kHz, was 3.9 kHz; the grass's 1.7 kHz, was 5.0 kHz)
  //    SPLASH  wading: a slap and a spray
  //    MOON    a muffled thud, as if felt through the suit: nothing above a few hundred Hz
  // ════════════════════════════════════════════════════════════════════════════════
  'STEP — METAL': { group: 'STEPS', project: 'pi-nebula', name: 'Step: metal deck', kind: 'perc', dur: 0.3, nodes: [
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
  'STEP — SAND': { group: 'STEPS', project: 'pi-nebula', name: 'Step: sand', kind: 'perc', dur: 0.3, nodes: [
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
  'STEP — DIRT': { group: 'STEPS', project: 'pi-nebula', name: 'Step: dirt', kind: 'perc', dur: 0.25, nodes: [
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
  'STEP — MUD': { group: 'STEPS', project: 'pi-nebula', name: 'Step: cracked mud', kind: 'perc', dur: 0.25, nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'th-f', type: 'filter', name: 'thump', ftype: 'lowpass', freq: 260, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'thump', gain: 0 },
    { id: 'th-e', type: 'env', name: 'thump', peak: 1, attack: 0.002, decay: 0.05, sustain: 0 },
    { id: 'ck-f', type: 'filter', name: 'crackle', ftype: 'bandpass', freq: 1700, Q: 1.2 },
    { id: 'ck-g', type: 'gain', name: 'crackle', gain: 0 },
    { id: 'ck-e', type: 'env', name: 'crackle', peak: 0.7, attack: 0.002, decay: 0.07, sustain: 0 },
    { id: 'cl', type: 'noise', name: 'cracks', freq: 300, steps: 1, loopLen: 1, rate: 1, level: 0.4 },
    { id: 'cl-g', type: 'gain', name: 'cracks', gain: 0.6 },
    { id: 'hi-f', type: 'filter', name: 'flakes', ftype: 'bandpass', freq: 3200, Q: 0.9 },
    { id: 'hi-g', type: 'gain', name: 'flakes', gain: 0 },
    { id: 'hi-e', type: 'env', name: 'flakes', peak: 0.12, attack: 0.001, decay: 0.05, sustain: 0, delay: 0.01 },
    { id: 't-ck', type: 'math', name: 'tone→crackle', mul: 250 },
    { id: 'muffle', type: 'filter', name: 'muffle', ftype: 'lowpass', freq: 1700, Q: 0.6 },
    { id: 'out', type: 'out', name: 'output', gain: 0.65 },
  ], cables: [
    { from: 'tone', to: 't-ck' }, { from: 't-ck', to: 'ck-f', port: 'freq' },
    { from: 'n', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'muffle' },
    { from: 'n', to: 'ck-f' }, { from: 'ck-f', to: 'ck-g' }, { from: 'ck-e', to: 'ck-g', port: 'gain' }, { from: 'ck-g', to: 'cl-g' }, { from: 'cl', to: 'cl-g', port: 'gain' }, { from: 'cl-g', to: 'muffle' },
    { from: 'n', to: 'hi-f' }, { from: 'hi-f', to: 'hi-g' }, { from: 'hi-e', to: 'hi-g', port: 'gain' }, { from: 'hi-g', to: 'muffle' },
    { from: 'muffle', to: 'out' },
  ] },
  'STEP — GRASS': { group: 'STEPS', project: 'pi-nebula', name: 'Step: grass', kind: 'perc', dur: 0.3, nodes: [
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
  'STEP — SPLASH': { group: 'STEPS', project: 'pi-nebula', name: 'Step: wading (splash)', kind: 'perc', dur: 0.4, nodes: [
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
  'STEP — MOON': { group: 'STEPS', project: 'pi-nebula', name: 'Step: the moon (a muffled thud)', kind: 'perc', dur: 0.3, nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'th-f', type: 'filter', name: 'thud', ftype: 'lowpass', freq: 220, Q: 1.4 },
    { id: 'th-g', type: 'gain', name: 'thud', gain: 0 },
    { id: 'th-e', type: 'env', name: 'thud', peak: 1.2, attack: 0.004, decay: 0.11, sustain: 0 },
    { id: 'bo-f', type: 'filter', name: 'body', ftype: 'bandpass', freq: 400, Q: 0.8 },
    { id: 'bo-g', type: 'gain', name: 'body', gain: 0 },
    { id: 'bo-e', type: 'env', name: 'body', peak: 0.7, attack: 0.003, decay: 0.06, sustain: 0 },
    { id: 't-th', type: 'math', name: 'tone→thud', mul: 30 },
    { id: 'out', type: 'out', name: 'output', gain: 1.2 },
  ], cables: [
    { from: 'tone', to: 't-th' }, { from: 't-th', to: 'th-f', port: 'freq' },
    { from: 'n', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'out' },
    { from: 'n', to: 'bo-f' }, { from: 'bo-f', to: 'bo-g' }, { from: 'bo-e', to: 'bo-g', port: 'gain' }, { from: 'bo-g', to: 'out' },
  ] },
  // ════════════════════════════════════════════════════════════════════════════════
  //  PI NEBULA — THE PETS (PETS 5, 2026-12-16; the station's cats and dogs, src/pets/petsounds.js). The game's maker
  //  chose from PETS 4's takes: "B, deeper and slower" (the purr), "A, light claw ticks ... Just make sure it's not
  //  too loud" (cats' and small dogs' paws), "A, a heavier pad with clear ticks" (big dogs' paws); the meows and barks
  //  are clips (pi-nebula/assets/sound/pets/). The paws carry a `tone` knob (0 as chosen) the game turns a little each
  //  paw, as the footsteps'. THE PANTING made again (his words on PETS 4's: "They sound too mechanical, they have some
  //  robot buzz in them. It probably needs to have a low frequency filter ... I think the dog panting needs to just be
  //  super repetitive and low"): breath noise only, no tone anywhere, each puff in and out shaped by a slow wave (4 or
  //  5.3 in-and-outs a second, below anything heard as a pitch) and lifted so it never goes below silence, the out a
  //  little lower and louder than the in, all through a low-pass. Three takes for him to choose by ear; A plays.
  // ════════════════════════════════════════════════════════════════════════════════
  'PET — PURR B': { group: 'PETS', project: 'pi-nebula', name: 'Purr B (deeper and slower)', kind: 'drone', dur: 6.4 , nodes: [
    { id: 'n', type: 'noise', name: 'air', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'lp', type: 'filter', name: 'throat', ftype: 'lowpass', freq: 380, Q: 0.8 },
    { id: 'pl', type: 'osc', name: 'purr pulses', wave: 'custom', harm: { real: [0,1,0.82,0.6724,0.5514,0.4521,0.3707,0.304,0.2493,0.2044,0.1676], imag: [0,0,0,0,0,0,0,0,0,0,0]}, freq: 22, level: 0.85 },
    { id: 'am', type: 'gain', name: 'pulsed air', gain: 0.12 },
    { id: 'bz', type: 'osc', name: 'purr buzz', wave: 'custom', harm: { real: [0,1,0.9,0.81,0.729,0.6561,0.5905,0.5314,0.4783,0.4305,0.3874,0.3487,0.3138,0.2824,0.2542], imag: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]}, freq: 22, level: 0.45 },
    { id: 'bzf', type: 'filter', name: 'buzz', ftype: 'lowpass', freq: 209, Q: 0.7 },
    { id: 'hi', type: 'filter', name: 'rasp', ftype: 'bandpass', freq: 1100, Q: 0.9 },
    { id: 'hig', type: 'gain', name: 'rasp', gain: 0.02 },
    { id: 'br', type: 'gain', name: 'breath', gain: 0.62 },
    { id: 'bo', type: 'osc', name: 'breathing', wave: 'custom', harm: { real: [0,-1], imag: [0,0]}, freq: 0.3125, level: 0.38 },
    { id: 'out', type: 'out', name: 'output', gain: 0.9 },
  ], cables: [
    { from: 'n', to: 'lp' }, { from: 'lp', to: 'am' }, { from: 'pl', to: 'am', port: 'gain' }, { from: 'n', to: 'hi' }, { from: 'hi', to: 'hig' }, { from: 'hig', to: 'am' }, { from: 'bz', to: 'bzf' }, { from: 'bzf', to: 'br' }, { from: 'am', to: 'br' }, { from: 'bo', to: 'br', port: 'gain' }, { from: 'br', to: 'out' },
  ] },
  'PET — PAW SMALL A': { group: 'PETS', project: 'pi-nebula', name: 'Paw: cats and small dogs (light claw ticks)', kind: 'perc', dur: 0.16 , nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'pf', type: 'filter', name: 'pad', ftype: 'lowpass', freq: 320, Q: 0.8 },
    { id: 'pg', type: 'gain', name: 'pad', gain: 0 },
    { id: 'pe', type: 'env', name: 'pad', peak: 0.35, attack: 0.003, decay: 0.025, sustain: 0 },
    { id: 'th', type: 'filter', name: 'claw', ftype: 'highpass', freq: 3120, Q: 0.7 },
    { id: 'tf', type: 'filter', name: 'claw', ftype: 'bandpass', freq: 5200, Q: 1.6 },
    { id: 'tg', type: 'gain', name: 'claw', gain: 0 },
    { id: 'rf', type: 'filter', name: 'deck ring', ftype: 'bandpass', freq: 3400, Q: 14 },
    { id: 'rg', type: 'gain', name: 'deck ring', gain: 0 },
    { id: 're', type: 'env', name: 'deck ring', peak: 0.05, attack: 0.001, decay: 0.06, sustain: 0, delay: 0.004 },
    { id: 't-tk', type: 'math', name: 'tone→claw', mul: 500 },
    { id: 't-pd', type: 'math', name: 'tone→pad', mul: 40 },
    { id: 'te0', type: 'env', name: 'claw 1', peak: 0.55, attack: 0.0004, decay: 0.005, sustain: 0, delay: 0.004 },
    { id: 'te1', type: 'env', name: 'claw 2', peak: 0.33, attack: 0.0004, decay: 0.005, sustain: 0, delay: 0.016 },
    { id: 'out', type: 'out', name: 'output', gain: 1 },
  ], cables: [
    { from: 'tone', to: 't-tk' }, { from: 't-tk', to: 'tf', port: 'freq' }, { from: 'tone', to: 't-pd' }, { from: 't-pd', to: 'pf', port: 'freq' }, { from: 'n', to: 'pf' }, { from: 'pf', to: 'pg' }, { from: 'pe', to: 'pg', port: 'gain' }, { from: 'pg', to: 'out' }, { from: 'n', to: 'th' }, { from: 'th', to: 'tf' }, { from: 'tf', to: 'tg' }, { from: 'tg', to: 'out' }, { from: 'n', to: 'rf' }, { from: 'rf', to: 'rg' }, { from: 're', to: 'rg', port: 'gain' }, { from: 'rg', to: 'out' }, { from: 'te0', to: 'tg', port: 'gain' }, { from: 'te1', to: 'tg', port: 'gain' },
  ] },
  'PET — PAW BIG A': { group: 'PETS', project: 'pi-nebula', name: 'Paw: big dogs (a heavier pad, clear ticks)', kind: 'perc', dur: 0.16 , nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'pf', type: 'filter', name: 'pad', ftype: 'lowpass', freq: 170, Q: 0.8 },
    { id: 'pg', type: 'gain', name: 'pad', gain: 0 },
    { id: 'pe', type: 'env', name: 'pad', peak: 1.1, attack: 0.003, decay: 0.05, sustain: 0 },
    { id: 'th', type: 'filter', name: 'claw', ftype: 'highpass', freq: 2160, Q: 0.7 },
    { id: 'tf', type: 'filter', name: 'claw', ftype: 'bandpass', freq: 3600, Q: 1.6 },
    { id: 'tg', type: 'gain', name: 'claw', gain: 0 },
    { id: 'rf', type: 'filter', name: 'deck ring', ftype: 'bandpass', freq: 2400, Q: 14 },
    { id: 'rg', type: 'gain', name: 'deck ring', gain: 0 },
    { id: 're', type: 'env', name: 'deck ring', peak: 0.12, attack: 0.001, decay: 0.06, sustain: 0, delay: 0.008 },
    { id: 't-tk', type: 'math', name: 'tone→claw', mul: 500 },
    { id: 't-pd', type: 'math', name: 'tone→pad', mul: 40 },
    { id: 'te0', type: 'env', name: 'claw 1', peak: 0.6, attack: 0.0004, decay: 0.005, sustain: 0, delay: 0.008 },
    { id: 'te1', type: 'env', name: 'claw 2', peak: 0.42, attack: 0.0004, decay: 0.005, sustain: 0, delay: 0.022 },
    { id: 'te2', type: 'env', name: 'claw 3', peak: 0.27, attack: 0.0004, decay: 0.005, sustain: 0, delay: 0.034 },
    { id: 'out', type: 'out', name: 'output', gain: 1 },
  ], cables: [
    { from: 'tone', to: 't-tk' }, { from: 't-tk', to: 'tf', port: 'freq' }, { from: 'tone', to: 't-pd' }, { from: 't-pd', to: 'pf', port: 'freq' }, { from: 'n', to: 'pf' }, { from: 'pf', to: 'pg' }, { from: 'pe', to: 'pg', port: 'gain' }, { from: 'pg', to: 'out' }, { from: 'n', to: 'th' }, { from: 'th', to: 'tf' }, { from: 'tf', to: 'tg' }, { from: 'tg', to: 'out' }, { from: 'n', to: 'rf' }, { from: 'rf', to: 'rg' }, { from: 're', to: 'rg', port: 'gain' }, { from: 'rg', to: 'out' }, { from: 'te0', to: 'tg', port: 'gain' }, { from: 'te1', to: 'tg', port: 'gain' }, { from: 'te2', to: 'tg', port: 'gain' },
  ] },
  'PET — PANT A': { group: 'PETS', project: 'pi-nebula', name: 'Panting A (4 a second, soft)', kind: 'drone', dur: 4 , nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'breath', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'in-f', type: 'filter', name: 'breath in', ftype: 'bandpass', freq: 1250, Q: 0.7 },
    { id: 'in-g', type: 'gain', name: 'breath in', gain: 0 },
    { id: 'in-w', type: 'osc', name: 'puff in', wave: 'custom', harm: { real: [0,0,-0.2546,0,0.0728,0,0.007,0,-0.002,0,-0.0025,0,-0.0013,0,-0.0001], imag: [0,0.3309,0,-0.1586,0,0.0167,0,0.0085,0,0.0025,0,-0.0002,0,-0.001,0]}, freq: 4, level: 0.8 },
    { id: 'in-l', type: 'value', name: 'puff in lift', value: 0.1782 },
    { id: 'out-f', type: 'filter', name: 'breath out', ftype: 'bandpass', freq: 900, Q: 0.6 },
    { id: 'out-g', type: 'gain', name: 'breath out', gain: 0 },
    { id: 'out-w', type: 'osc', name: 'puff out', wave: 'custom', harm: { real: [0,0,-0.2579,0,0.0606,0,0.0097,0,0.0006,0,-0.0014,0,-0.0013,0,-0.0007], imag: [0,-0.3459,0,0.1508,0,-0.0075,0,-0.0066,0,-0.0032,0,-0.0009,0,0.0002,0]}, freq: 4, level: 1 },
    { id: 'out-l', type: 'value', name: 'puff out lift', value: 0.2372 },
    { id: 'soft', type: 'filter', name: 'soft and low', ftype: 'lowpass', freq: 1100, Q: 0.5 },
    { id: 't-lp', type: 'math', name: 'tone→soft', mul: 150 },
    { id: 'out', type: 'out', name: 'output', gain: 1.5 },
  ], cables: [
    { from: 'tone', to: 't-lp' }, { from: 't-lp', to: 'soft', port: 'freq' }, { from: 'n', to: 'in-f' }, { from: 'in-f', to: 'in-g' }, { from: 'in-w', to: 'in-g', port: 'gain' }, { from: 'in-l', to: 'in-g', port: 'gain' }, { from: 'in-g', to: 'soft' }, { from: 'n', to: 'out-f' }, { from: 'out-f', to: 'out-g' }, { from: 'out-w', to: 'out-g', port: 'gain' }, { from: 'out-l', to: 'out-g', port: 'gain' }, { from: 'out-g', to: 'soft' }, { from: 'soft', to: 'out' },
  ] },
  'PET — PANT B': { group: 'PETS', project: 'pi-nebula', name: 'Panting B (4 a second, fuller)', kind: 'drone', dur: 4 , nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'breath', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'in-f', type: 'filter', name: 'breath in', ftype: 'bandpass', freq: 1100, Q: 0.7 },
    { id: 'in-g', type: 'gain', name: 'breath in', gain: 0 },
    { id: 'in-w', type: 'osc', name: 'puff in', wave: 'custom', harm: { real: [0,0,-0.2599,0,0.0485,0,0.0106,0,0.0025,0,0,0,-0.0007,0,-0.0007], imag: [0,0.3604,0,-0.1417,0,0,0,0.0039,0,0.0028,0,0.0015,0,0.0006,0]}, freq: 4, level: 0.8 },
    { id: 'in-l', type: 'value', name: 'puff in lift', value: 0.2016 },
    { id: 'out-f', type: 'filter', name: 'breath out', ftype: 'bandpass', freq: 750, Q: 0.6 },
    { id: 'out-g', type: 'gain', name: 'breath out', gain: 0 },
    { id: 'out-w', type: 'osc', name: 'puff out', wave: 'custom', harm: { real: [0,0,-0.2604,0,0.0369,0,0.0099,0,0.0035,0,0.0011,0,0.0001,0,-0.0002], imag: [0,-0.3743,0,0.1316,0,0.0058,0,-0.0011,0,-0.0017,0,-0.0013,0,-0.0008,0]}, freq: 4, level: 1 },
    { id: 'out-l', type: 'value', name: 'puff out lift', value: 0.2678 },
    { id: 'soft', type: 'filter', name: 'soft and low', ftype: 'lowpass', freq: 1700, Q: 0.5 },
    { id: 't-lp', type: 'math', name: 'tone→soft', mul: 150 },
    { id: 'out', type: 'out', name: 'output', gain: 1.3 },
  ], cables: [
    { from: 'tone', to: 't-lp' }, { from: 't-lp', to: 'soft', port: 'freq' }, { from: 'n', to: 'in-f' }, { from: 'in-f', to: 'in-g' }, { from: 'in-w', to: 'in-g', port: 'gain' }, { from: 'in-l', to: 'in-g', port: 'gain' }, { from: 'in-g', to: 'soft' }, { from: 'n', to: 'out-f' }, { from: 'out-f', to: 'out-g' }, { from: 'out-w', to: 'out-g', port: 'gain' }, { from: 'out-l', to: 'out-g', port: 'gain' }, { from: 'out-g', to: 'soft' }, { from: 'soft', to: 'out' },
  ] },
  'PET — PANT C': { group: 'PETS', project: 'pi-nebula', name: 'Panting C (5.3 a second, as measured)', kind: 'drone', dur: 4 , nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'breath', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'in-f', type: 'filter', name: 'breath in', ftype: 'bandpass', freq: 1250, Q: 0.7 },
    { id: 'in-g', type: 'gain', name: 'breath in', gain: 0 },
    { id: 'in-w', type: 'osc', name: 'puff in', wave: 'custom', harm: { real: [0,0,-0.25,0,0.0848,0,0.0021,0,-0.0048,0,-0.0029,0,-0.0004,0,0.0007], imag: [0,0.3154,0,-0.1649,0,0.0273,0,0.0091,0,0.0008,0,-0.0016,0,-0.0013,0]}, freq: 5.3, level: 0.8 },
    { id: 'in-l', type: 'value', name: 'puff in lift', value: 0.1662 },
    { id: 'out-f', type: 'filter', name: 'breath out', ftype: 'bandpass', freq: 900, Q: 0.6 },
    { id: 'out-g', type: 'gain', name: 'breath out', gain: 0 },
    { id: 'out-w', type: 'osc', name: 'puff out', wave: 'custom', harm: { real: [0,0,-0.2546,0,0.0728,0,0.007,0,-0.002,0,-0.0025,0,-0.0013,0,-0.0001], imag: [0,-0.3309,0,0.1586,0,-0.0167,0,-0.0085,0,-0.0025,0,0.0002,0,0.001,0]}, freq: 5.3, level: 1 },
    { id: 'out-l', type: 'value', name: 'puff out lift', value: 0.2228 },
    { id: 'soft', type: 'filter', name: 'soft and low', ftype: 'lowpass', freq: 1100, Q: 0.5 },
    { id: 't-lp', type: 'math', name: 'tone→soft', mul: 150 },
    { id: 'out', type: 'out', name: 'output', gain: 1.5 },
  ], cables: [
    { from: 'tone', to: 't-lp' }, { from: 't-lp', to: 'soft', port: 'freq' }, { from: 'n', to: 'in-f' }, { from: 'in-f', to: 'in-g' }, { from: 'in-w', to: 'in-g', port: 'gain' }, { from: 'in-l', to: 'in-g', port: 'gain' }, { from: 'in-g', to: 'soft' }, { from: 'n', to: 'out-f' }, { from: 'out-f', to: 'out-g' }, { from: 'out-w', to: 'out-g', port: 'gain' }, { from: 'out-l', to: 'out-g', port: 'gain' }, { from: 'out-g', to: 'soft' }, { from: 'soft', to: 'out' },
  ] },
  // PETS 7 (2026-12-17): the game's maker asked for the panting slower. D and E are A exactly (the same breath, bands,
  //  low-pass and puff shapes, each puff the same share of its in-and-out), at 3 and 2.5 in-and-outs a second. The game
  //  plays D for the small dogs and E for the big dogs (src/pets/petsounds.js); A, B and C stay here.
  'PET — PANT D': { group: 'PETS', project: 'pi-nebula', name: 'Panting D (3 a second, A slower)', kind: 'drone', dur: 4 , nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'breath', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'in-f', type: 'filter', name: 'breath in', ftype: 'bandpass', freq: 1250, Q: 0.7 },
    { id: 'in-g', type: 'gain', name: 'breath in', gain: 0 },
    { id: 'in-w', type: 'osc', name: 'puff in', wave: 'custom', harm: { real: [0,0,-0.2546,0,0.0728,0,0.007,0,-0.002,0,-0.0025,0,-0.0013,0,-0.0001], imag: [0,0.3309,0,-0.1586,0,0.0167,0,0.0085,0,0.0025,0,-0.0002,0,-0.001,0]}, freq: 3, level: 0.8 },
    { id: 'in-l', type: 'value', name: 'puff in lift', value: 0.1782 },
    { id: 'out-f', type: 'filter', name: 'breath out', ftype: 'bandpass', freq: 900, Q: 0.6 },
    { id: 'out-g', type: 'gain', name: 'breath out', gain: 0 },
    { id: 'out-w', type: 'osc', name: 'puff out', wave: 'custom', harm: { real: [0,0,-0.2579,0,0.0606,0,0.0097,0,0.0006,0,-0.0014,0,-0.0013,0,-0.0007], imag: [0,-0.3459,0,0.1508,0,-0.0075,0,-0.0066,0,-0.0032,0,-0.0009,0,0.0002,0]}, freq: 3, level: 1 },
    { id: 'out-l', type: 'value', name: 'puff out lift', value: 0.2372 },
    { id: 'soft', type: 'filter', name: 'soft and low', ftype: 'lowpass', freq: 1100, Q: 0.5 },
    { id: 't-lp', type: 'math', name: 'tone→soft', mul: 150 },
    { id: 'out', type: 'out', name: 'output', gain: 1.5 },
  ], cables: [
    { from: 'tone', to: 't-lp' }, { from: 't-lp', to: 'soft', port: 'freq' }, { from: 'n', to: 'in-f' }, { from: 'in-f', to: 'in-g' }, { from: 'in-w', to: 'in-g', port: 'gain' }, { from: 'in-l', to: 'in-g', port: 'gain' }, { from: 'in-g', to: 'soft' }, { from: 'n', to: 'out-f' }, { from: 'out-f', to: 'out-g' }, { from: 'out-w', to: 'out-g', port: 'gain' }, { from: 'out-l', to: 'out-g', port: 'gain' }, { from: 'out-g', to: 'soft' }, { from: 'soft', to: 'out' },
  ] },
  'PET — PANT E': { group: 'PETS', project: 'pi-nebula', name: 'Panting E (2.5 a second, A slower still)', kind: 'drone', dur: 4 , nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'breath', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'in-f', type: 'filter', name: 'breath in', ftype: 'bandpass', freq: 1250, Q: 0.7 },
    { id: 'in-g', type: 'gain', name: 'breath in', gain: 0 },
    { id: 'in-w', type: 'osc', name: 'puff in', wave: 'custom', harm: { real: [0,0,-0.2546,0,0.0728,0,0.007,0,-0.002,0,-0.0025,0,-0.0013,0,-0.0001], imag: [0,0.3309,0,-0.1586,0,0.0167,0,0.0085,0,0.0025,0,-0.0002,0,-0.001,0]}, freq: 2.5, level: 0.8 },
    { id: 'in-l', type: 'value', name: 'puff in lift', value: 0.1782 },
    { id: 'out-f', type: 'filter', name: 'breath out', ftype: 'bandpass', freq: 900, Q: 0.6 },
    { id: 'out-g', type: 'gain', name: 'breath out', gain: 0 },
    { id: 'out-w', type: 'osc', name: 'puff out', wave: 'custom', harm: { real: [0,0,-0.2579,0,0.0606,0,0.0097,0,0.0006,0,-0.0014,0,-0.0013,0,-0.0007], imag: [0,-0.3459,0,0.1508,0,-0.0075,0,-0.0066,0,-0.0032,0,-0.0009,0,0.0002,0]}, freq: 2.5, level: 1 },
    { id: 'out-l', type: 'value', name: 'puff out lift', value: 0.2372 },
    { id: 'soft', type: 'filter', name: 'soft and low', ftype: 'lowpass', freq: 1100, Q: 0.5 },
    { id: 't-lp', type: 'math', name: 'tone→soft', mul: 150 },
    { id: 'out', type: 'out', name: 'output', gain: 1.5 },
  ], cables: [
    { from: 'tone', to: 't-lp' }, { from: 't-lp', to: 'soft', port: 'freq' }, { from: 'n', to: 'in-f' }, { from: 'in-f', to: 'in-g' }, { from: 'in-w', to: 'in-g', port: 'gain' }, { from: 'in-l', to: 'in-g', port: 'gain' }, { from: 'in-g', to: 'soft' }, { from: 'n', to: 'out-f' }, { from: 'out-f', to: 'out-g' }, { from: 'out-w', to: 'out-g', port: 'gain' }, { from: 'out-l', to: 'out-g', port: 'gain' }, { from: 'out-g', to: 'soft' }, { from: 'soft', to: 'out' },
  ] },
  // PETS 8 (the game's maker on D and E: "I think the speed is fine, but it doesn't sound right. It sounds too scratchy.
  // It needs to be more breathy"): D and E measured as bursts of a narrow mid band switched on and off out of silence (a
  // third of each in-and-out at -54 dB, swelling about 14 dB in 10 ms), the same noise every second. These three keep
  // the speeds (SMALL 3 in-and-outs a second, BIG 2.5) and D's loudness, and differ in how much air they have: the in
  // and out breaths swell and fade into each other with a little air always moving, the noise loop 2.5 s long.
  //   F  smooth and dark (held under 1 kHz, no air)   G  airy (soft air above 2 kHz)   H  between (the game's)
  // Made by ~/pw/space-math/rigs/pets-8/sl/pant8.mjs; measured by rigs/pets-8/measure.py.
  'PET — PANT F SMALL': { group: 'PETS', project: 'pi-nebula', name: 'Panting F (smooth and dark; 3 a second, small dogs)', kind: 'drone', dur: 4 , nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'breath', freq: 600, steps: 256, loopLen: 2.5, rate: 1, level: 1 },
    { id: 'in-f', type: 'filter', name: 'breath in', ftype: 'bandpass', freq: 900, Q: 0.35 },
    { id: 'in-g', type: 'gain', name: 'breath in', gain: 0 },
    { id: 'in-w', type: 'osc', name: 'swell in', wave: 'custom', harm: { real: [0,0,-0.2303,0,-0.0136,0,-0.0047,0,-0.0021,0,-0.001,0,-0.0005,0,-0.0002], imag: [0,0.4555,0,-0.0492,0,-0.0055,0,-0.0008,0,0.0002,0,0.0004,0,0.0004,0]}, freq: 3, level: 0.8 },
    { id: 'in-l', type: 'value', name: 'swell in lift', value: 0.312 },
    { id: 'out-f', type: 'filter', name: 'breath out', ftype: 'bandpass', freq: 650, Q: 0.3 },
    { id: 'out-g', type: 'gain', name: 'breath out', gain: 0 },
    { id: 'out-w', type: 'osc', name: 'swell out', wave: 'custom', harm: { real: [0,0,-0.2303,0,-0.0136,0,-0.0047,0,-0.0021,0,-0.001,0,-0.0005,0,-0.0002], imag: [0,-0.4555,0,0.0492,0,0.0055,0,0.0008,0,-0.0002,0,-0.0004,0,-0.0004,0]}, freq: 3, level: 1 },
    { id: 'out-l', type: 'value', name: 'swell out lift', value: 0.39 },
    { id: 'fl', type: 'value', name: 'air always moving', value: 0.12 },
    { id: 'soft', type: 'filter', name: 'soft and low', ftype: 'lowpass', freq: 950, Q: 0.5 },
    { id: 't-lp', type: 'math', name: 'tone→soft', mul: 150 },
    { id: 'out', type: 'out', name: 'output', gain: 0.834 },
  ], cables: [
    { from: 'tone', to: 't-lp' }, { from: 't-lp', to: 'soft', port: 'freq' }, { from: 'n', to: 'in-f' }, { from: 'in-f', to: 'in-g' }, { from: 'in-w', to: 'in-g', port: 'gain' }, { from: 'in-l', to: 'in-g', port: 'gain' }, { from: 'fl', to: 'in-g', port: 'gain' }, { from: 'in-g', to: 'soft' }, { from: 'n', to: 'out-f' }, { from: 'out-f', to: 'out-g' }, { from: 'out-w', to: 'out-g', port: 'gain' }, { from: 'out-l', to: 'out-g', port: 'gain' }, { from: 'fl', to: 'out-g', port: 'gain' }, { from: 'out-g', to: 'soft' }, { from: 'soft', to: 'out' },
  ] },
  'PET — PANT F BIG': { group: 'PETS', project: 'pi-nebula', name: 'Panting F (smooth and dark; 2.5 a second, big dogs)', kind: 'drone', dur: 4 , nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'breath', freq: 600, steps: 256, loopLen: 2.5, rate: 1, level: 1 },
    { id: 'in-f', type: 'filter', name: 'breath in', ftype: 'bandpass', freq: 900, Q: 0.35 },
    { id: 'in-g', type: 'gain', name: 'breath in', gain: 0 },
    { id: 'in-w', type: 'osc', name: 'swell in', wave: 'custom', harm: { real: [0,0,-0.2303,0,-0.0136,0,-0.0047,0,-0.0021,0,-0.001,0,-0.0005,0,-0.0002], imag: [0,0.4555,0,-0.0492,0,-0.0055,0,-0.0008,0,0.0002,0,0.0004,0,0.0004,0]}, freq: 2.5, level: 0.8 },
    { id: 'in-l', type: 'value', name: 'swell in lift', value: 0.312 },
    { id: 'out-f', type: 'filter', name: 'breath out', ftype: 'bandpass', freq: 650, Q: 0.3 },
    { id: 'out-g', type: 'gain', name: 'breath out', gain: 0 },
    { id: 'out-w', type: 'osc', name: 'swell out', wave: 'custom', harm: { real: [0,0,-0.2303,0,-0.0136,0,-0.0047,0,-0.0021,0,-0.001,0,-0.0005,0,-0.0002], imag: [0,-0.4555,0,0.0492,0,0.0055,0,0.0008,0,-0.0002,0,-0.0004,0,-0.0004,0]}, freq: 2.5, level: 1 },
    { id: 'out-l', type: 'value', name: 'swell out lift', value: 0.39 },
    { id: 'fl', type: 'value', name: 'air always moving', value: 0.12 },
    { id: 'soft', type: 'filter', name: 'soft and low', ftype: 'lowpass', freq: 950, Q: 0.5 },
    { id: 't-lp', type: 'math', name: 'tone→soft', mul: 150 },
    { id: 'out', type: 'out', name: 'output', gain: 0.834 },
  ], cables: [
    { from: 'tone', to: 't-lp' }, { from: 't-lp', to: 'soft', port: 'freq' }, { from: 'n', to: 'in-f' }, { from: 'in-f', to: 'in-g' }, { from: 'in-w', to: 'in-g', port: 'gain' }, { from: 'in-l', to: 'in-g', port: 'gain' }, { from: 'fl', to: 'in-g', port: 'gain' }, { from: 'in-g', to: 'soft' }, { from: 'n', to: 'out-f' }, { from: 'out-f', to: 'out-g' }, { from: 'out-w', to: 'out-g', port: 'gain' }, { from: 'out-l', to: 'out-g', port: 'gain' }, { from: 'fl', to: 'out-g', port: 'gain' }, { from: 'out-g', to: 'soft' }, { from: 'soft', to: 'out' },
  ] },
  'PET — PANT G SMALL': { group: 'PETS', project: 'pi-nebula', name: 'Panting G (airy; 3 a second, small dogs)', kind: 'drone', dur: 4 , nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'breath', freq: 600, steps: 256, loopLen: 2.5, rate: 1, level: 1 },
    { id: 'in-f', type: 'filter', name: 'breath in', ftype: 'bandpass', freq: 1400, Q: 0.35 },
    { id: 'in-g', type: 'gain', name: 'breath in', gain: 0 },
    { id: 'in-w', type: 'osc', name: 'swell in', wave: 'custom', harm: { real: [0,0,-0.2303,0,-0.0136,0,-0.0047,0,-0.0021,0,-0.001,0,-0.0005,0,-0.0002], imag: [0,0.4555,0,-0.0492,0,-0.0055,0,-0.0008,0,0.0002,0,0.0004,0,0.0004,0]}, freq: 3, level: 0.8 },
    { id: 'in-l', type: 'value', name: 'swell in lift', value: 0.312 },
    { id: 'out-f', type: 'filter', name: 'breath out', ftype: 'bandpass', freq: 1050, Q: 0.3 },
    { id: 'out-g', type: 'gain', name: 'breath out', gain: 0 },
    { id: 'out-w', type: 'osc', name: 'swell out', wave: 'custom', harm: { real: [0,0,-0.2303,0,-0.0136,0,-0.0047,0,-0.0021,0,-0.001,0,-0.0005,0,-0.0002], imag: [0,-0.4555,0,0.0492,0,0.0055,0,0.0008,0,-0.0002,0,-0.0004,0,-0.0004,0]}, freq: 3, level: 1 },
    { id: 'out-l', type: 'value', name: 'swell out lift', value: 0.39 },
    { id: 'fl', type: 'value', name: 'air always moving', value: 0.1 },
    { id: 'soft', type: 'filter', name: 'soft and low', ftype: 'lowpass', freq: 2000, Q: 0.5 },
    { id: 't-lp', type: 'math', name: 'tone→soft', mul: 150 },
    { id: 'air-f', type: 'filter', name: 'air', ftype: 'highpass', freq: 2200, Q: 0.5 },
    { id: 'air-g', type: 'gain', name: 'air', gain: 0 },
    { id: 'air-lv', type: 'gain', name: 'air level', gain: 0.35 },
    { id: 'air-lp', type: 'filter', name: 'air top', ftype: 'lowpass', freq: 5000, Q: 0.5 },
    { id: 'out', type: 'out', name: 'output', gain: 0.697 },
  ], cables: [
    { from: 'tone', to: 't-lp' }, { from: 't-lp', to: 'soft', port: 'freq' }, { from: 'n', to: 'in-f' }, { from: 'in-f', to: 'in-g' }, { from: 'in-w', to: 'in-g', port: 'gain' }, { from: 'in-l', to: 'in-g', port: 'gain' }, { from: 'fl', to: 'in-g', port: 'gain' }, { from: 'in-g', to: 'soft' }, { from: 'n', to: 'out-f' }, { from: 'out-f', to: 'out-g' }, { from: 'out-w', to: 'out-g', port: 'gain' }, { from: 'out-l', to: 'out-g', port: 'gain' }, { from: 'fl', to: 'out-g', port: 'gain' }, { from: 'out-g', to: 'soft' }, { from: 'soft', to: 'out' }, { from: 'n', to: 'air-f' }, { from: 'air-f', to: 'air-g' }, { from: 'in-w', to: 'air-g', port: 'gain' }, { from: 'in-l', to: 'air-g', port: 'gain' }, { from: 'out-w', to: 'air-g', port: 'gain' }, { from: 'out-l', to: 'air-g', port: 'gain' }, { from: 'fl', to: 'air-g', port: 'gain' }, { from: 'air-g', to: 'air-lv' }, { from: 'air-lv', to: 'air-lp' }, { from: 'air-lp', to: 'out' },
  ] },
  'PET — PANT G BIG': { group: 'PETS', project: 'pi-nebula', name: 'Panting G (airy; 2.5 a second, big dogs)', kind: 'drone', dur: 4 , nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'breath', freq: 600, steps: 256, loopLen: 2.5, rate: 1, level: 1 },
    { id: 'in-f', type: 'filter', name: 'breath in', ftype: 'bandpass', freq: 1400, Q: 0.35 },
    { id: 'in-g', type: 'gain', name: 'breath in', gain: 0 },
    { id: 'in-w', type: 'osc', name: 'swell in', wave: 'custom', harm: { real: [0,0,-0.2303,0,-0.0136,0,-0.0047,0,-0.0021,0,-0.001,0,-0.0005,0,-0.0002], imag: [0,0.4555,0,-0.0492,0,-0.0055,0,-0.0008,0,0.0002,0,0.0004,0,0.0004,0]}, freq: 2.5, level: 0.8 },
    { id: 'in-l', type: 'value', name: 'swell in lift', value: 0.312 },
    { id: 'out-f', type: 'filter', name: 'breath out', ftype: 'bandpass', freq: 1050, Q: 0.3 },
    { id: 'out-g', type: 'gain', name: 'breath out', gain: 0 },
    { id: 'out-w', type: 'osc', name: 'swell out', wave: 'custom', harm: { real: [0,0,-0.2303,0,-0.0136,0,-0.0047,0,-0.0021,0,-0.001,0,-0.0005,0,-0.0002], imag: [0,-0.4555,0,0.0492,0,0.0055,0,0.0008,0,-0.0002,0,-0.0004,0,-0.0004,0]}, freq: 2.5, level: 1 },
    { id: 'out-l', type: 'value', name: 'swell out lift', value: 0.39 },
    { id: 'fl', type: 'value', name: 'air always moving', value: 0.1 },
    { id: 'soft', type: 'filter', name: 'soft and low', ftype: 'lowpass', freq: 2000, Q: 0.5 },
    { id: 't-lp', type: 'math', name: 'tone→soft', mul: 150 },
    { id: 'air-f', type: 'filter', name: 'air', ftype: 'highpass', freq: 2200, Q: 0.5 },
    { id: 'air-g', type: 'gain', name: 'air', gain: 0 },
    { id: 'air-lv', type: 'gain', name: 'air level', gain: 0.35 },
    { id: 'air-lp', type: 'filter', name: 'air top', ftype: 'lowpass', freq: 5000, Q: 0.5 },
    { id: 'out', type: 'out', name: 'output', gain: 0.697 },
  ], cables: [
    { from: 'tone', to: 't-lp' }, { from: 't-lp', to: 'soft', port: 'freq' }, { from: 'n', to: 'in-f' }, { from: 'in-f', to: 'in-g' }, { from: 'in-w', to: 'in-g', port: 'gain' }, { from: 'in-l', to: 'in-g', port: 'gain' }, { from: 'fl', to: 'in-g', port: 'gain' }, { from: 'in-g', to: 'soft' }, { from: 'n', to: 'out-f' }, { from: 'out-f', to: 'out-g' }, { from: 'out-w', to: 'out-g', port: 'gain' }, { from: 'out-l', to: 'out-g', port: 'gain' }, { from: 'fl', to: 'out-g', port: 'gain' }, { from: 'out-g', to: 'soft' }, { from: 'soft', to: 'out' }, { from: 'n', to: 'air-f' }, { from: 'air-f', to: 'air-g' }, { from: 'in-w', to: 'air-g', port: 'gain' }, { from: 'in-l', to: 'air-g', port: 'gain' }, { from: 'out-w', to: 'air-g', port: 'gain' }, { from: 'out-l', to: 'air-g', port: 'gain' }, { from: 'fl', to: 'air-g', port: 'gain' }, { from: 'air-g', to: 'air-lv' }, { from: 'air-lv', to: 'air-lp' }, { from: 'air-lp', to: 'out' },
  ] },
  'PET — PANT H SMALL': { group: 'PETS', project: 'pi-nebula', name: 'Panting H (between; 3 a second, small dogs)', kind: 'drone', dur: 4 , nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'breath', freq: 600, steps: 256, loopLen: 2.5, rate: 1, level: 1 },
    { id: 'in-f', type: 'filter', name: 'breath in', ftype: 'bandpass', freq: 1150, Q: 0.35 },
    { id: 'in-g', type: 'gain', name: 'breath in', gain: 0 },
    { id: 'in-w', type: 'osc', name: 'swell in', wave: 'custom', harm: { real: [0,0,-0.2303,0,-0.0136,0,-0.0047,0,-0.0021,0,-0.001,0,-0.0005,0,-0.0002], imag: [0,0.4555,0,-0.0492,0,-0.0055,0,-0.0008,0,0.0002,0,0.0004,0,0.0004,0]}, freq: 3, level: 0.8 },
    { id: 'in-l', type: 'value', name: 'swell in lift', value: 0.312 },
    { id: 'out-f', type: 'filter', name: 'breath out', ftype: 'bandpass', freq: 850, Q: 0.3 },
    { id: 'out-g', type: 'gain', name: 'breath out', gain: 0 },
    { id: 'out-w', type: 'osc', name: 'swell out', wave: 'custom', harm: { real: [0,0,-0.2303,0,-0.0136,0,-0.0047,0,-0.0021,0,-0.001,0,-0.0005,0,-0.0002], imag: [0,-0.4555,0,0.0492,0,0.0055,0,0.0008,0,-0.0002,0,-0.0004,0,-0.0004,0]}, freq: 3, level: 1 },
    { id: 'out-l', type: 'value', name: 'swell out lift', value: 0.39 },
    { id: 'fl', type: 'value', name: 'air always moving', value: 0.11 },
    { id: 'soft', type: 'filter', name: 'soft and low', ftype: 'lowpass', freq: 1600, Q: 0.5 },
    { id: 't-lp', type: 'math', name: 'tone→soft', mul: 150 },
    { id: 'air-f', type: 'filter', name: 'air', ftype: 'highpass', freq: 2200, Q: 0.5 },
    { id: 'air-g', type: 'gain', name: 'air', gain: 0 },
    { id: 'air-lv', type: 'gain', name: 'air level', gain: 0.18 },
    { id: 'air-lp', type: 'filter', name: 'air top', ftype: 'lowpass', freq: 6500, Q: 0.5 },
    { id: 'out', type: 'out', name: 'output', gain: 0.677 },
  ], cables: [
    { from: 'tone', to: 't-lp' }, { from: 't-lp', to: 'soft', port: 'freq' }, { from: 'n', to: 'in-f' }, { from: 'in-f', to: 'in-g' }, { from: 'in-w', to: 'in-g', port: 'gain' }, { from: 'in-l', to: 'in-g', port: 'gain' }, { from: 'fl', to: 'in-g', port: 'gain' }, { from: 'in-g', to: 'soft' }, { from: 'n', to: 'out-f' }, { from: 'out-f', to: 'out-g' }, { from: 'out-w', to: 'out-g', port: 'gain' }, { from: 'out-l', to: 'out-g', port: 'gain' }, { from: 'fl', to: 'out-g', port: 'gain' }, { from: 'out-g', to: 'soft' }, { from: 'soft', to: 'out' }, { from: 'n', to: 'air-f' }, { from: 'air-f', to: 'air-g' }, { from: 'in-w', to: 'air-g', port: 'gain' }, { from: 'in-l', to: 'air-g', port: 'gain' }, { from: 'out-w', to: 'air-g', port: 'gain' }, { from: 'out-l', to: 'air-g', port: 'gain' }, { from: 'fl', to: 'air-g', port: 'gain' }, { from: 'air-g', to: 'air-lv' }, { from: 'air-lv', to: 'air-lp' }, { from: 'air-lp', to: 'out' },
  ] },
  'PET — PANT H BIG': { group: 'PETS', project: 'pi-nebula', name: 'Panting H (between; 2.5 a second, big dogs)', kind: 'drone', dur: 4 , nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'breath', freq: 600, steps: 256, loopLen: 2.5, rate: 1, level: 1 },
    { id: 'in-f', type: 'filter', name: 'breath in', ftype: 'bandpass', freq: 1150, Q: 0.35 },
    { id: 'in-g', type: 'gain', name: 'breath in', gain: 0 },
    { id: 'in-w', type: 'osc', name: 'swell in', wave: 'custom', harm: { real: [0,0,-0.2303,0,-0.0136,0,-0.0047,0,-0.0021,0,-0.001,0,-0.0005,0,-0.0002], imag: [0,0.4555,0,-0.0492,0,-0.0055,0,-0.0008,0,0.0002,0,0.0004,0,0.0004,0]}, freq: 2.5, level: 0.8 },
    { id: 'in-l', type: 'value', name: 'swell in lift', value: 0.312 },
    { id: 'out-f', type: 'filter', name: 'breath out', ftype: 'bandpass', freq: 850, Q: 0.3 },
    { id: 'out-g', type: 'gain', name: 'breath out', gain: 0 },
    { id: 'out-w', type: 'osc', name: 'swell out', wave: 'custom', harm: { real: [0,0,-0.2303,0,-0.0136,0,-0.0047,0,-0.0021,0,-0.001,0,-0.0005,0,-0.0002], imag: [0,-0.4555,0,0.0492,0,0.0055,0,0.0008,0,-0.0002,0,-0.0004,0,-0.0004,0]}, freq: 2.5, level: 1 },
    { id: 'out-l', type: 'value', name: 'swell out lift', value: 0.39 },
    { id: 'fl', type: 'value', name: 'air always moving', value: 0.11 },
    { id: 'soft', type: 'filter', name: 'soft and low', ftype: 'lowpass', freq: 1600, Q: 0.5 },
    { id: 't-lp', type: 'math', name: 'tone→soft', mul: 150 },
    { id: 'air-f', type: 'filter', name: 'air', ftype: 'highpass', freq: 2200, Q: 0.5 },
    { id: 'air-g', type: 'gain', name: 'air', gain: 0 },
    { id: 'air-lv', type: 'gain', name: 'air level', gain: 0.18 },
    { id: 'air-lp', type: 'filter', name: 'air top', ftype: 'lowpass', freq: 6500, Q: 0.5 },
    { id: 'out', type: 'out', name: 'output', gain: 0.677 },
  ], cables: [
    { from: 'tone', to: 't-lp' }, { from: 't-lp', to: 'soft', port: 'freq' }, { from: 'n', to: 'in-f' }, { from: 'in-f', to: 'in-g' }, { from: 'in-w', to: 'in-g', port: 'gain' }, { from: 'in-l', to: 'in-g', port: 'gain' }, { from: 'fl', to: 'in-g', port: 'gain' }, { from: 'in-g', to: 'soft' }, { from: 'n', to: 'out-f' }, { from: 'out-f', to: 'out-g' }, { from: 'out-w', to: 'out-g', port: 'gain' }, { from: 'out-l', to: 'out-g', port: 'gain' }, { from: 'fl', to: 'out-g', port: 'gain' }, { from: 'out-g', to: 'soft' }, { from: 'soft', to: 'out' }, { from: 'n', to: 'air-f' }, { from: 'air-f', to: 'air-g' }, { from: 'in-w', to: 'air-g', port: 'gain' }, { from: 'in-l', to: 'air-g', port: 'gain' }, { from: 'out-w', to: 'air-g', port: 'gain' }, { from: 'out-l', to: 'air-g', port: 'gain' }, { from: 'fl', to: 'air-g', port: 'gain' }, { from: 'air-g', to: 'air-lv' }, { from: 'air-lv', to: 'air-lp' }, { from: 'air-lp', to: 'out' },
  ] },
  // ── end of PI NEBULA ──
};
