// THE DINO LAB HEARD (DINO SOUND 1 and 2). The game's maker, 2026-12-18, asked whether the lab should play the duck-bills'
// warning call when one spots a hunter: "Yes: play the duck-bill warning I pick, louder the nearer the camera is"; and
// 2026-12-19 (DS-32): "Yes: every call and warning, each with the sound I picked"; (DS-31) "Yes: young ones higher, the
// biggest lower"; (DS-30) "Yes: quiet at the fast speeds"; (DS-29, how loud a far herd is) "Right as it is".
// DINO SOUND 3 (2026-12-20), asked whether the hurt cries and the sea animals' breath should get their moments next: "Yes: both
// next"; asked about one kind heard at most 8 times a minute: "About right".
// Every land group's call and warning plays here (GROUPS). A new sound comes by the same road:
//   1. the recording prepared into the Sound Lab's clips/dino/ (~/pw/space-math/rigs/dino-sound-1/make_clip.sh <key>)
//   2. a patch with a CLIP node naming it, written in the Sound Lab's sounds/dino.js
//   3. node tools/sync.mjs dino <this lab>/audio/patch.js   (the engine, the dino sounds, and the recordings beside it)
//   4. its patch named in GROUPS below (which kinds, the call, the warning)
// No sound is made or wired here: every sound is a Sound Lab patch played by this lab's copy of the Sound Lab's engine
// (audio/patch.js, made by tools/sync.mjs: never edit it).
//
// THE RULES (plain, no page: tests/sound.test.mjs checks each):
//   - which calls: the frame's `calls` (CALL_STRIDE numbers each: x, y, kind, why, how far it carries, the caller's weight
//     in kg). The kind is the simulation's kind number (SPECIES index: 7 the duck-bills). why 2 is a warning (a herd animal
//     that has noticed a hunter) and plays its group's warning; why 0 (a male calling on his ground), 1 (a male calling
//     for females) and 3 (a female calling for a male) all play its group's call. The sea animals have no sound here.
//   - how loud: full within HEAR.near metres of the camera, then softer as one over the distance (as Mathwood's animals),
//     and faded out to nothing at the distance the call carries (its own r: a duck-bill's carries 0.7 to 2.3 km), so a
//     call is never heard from farther than it carries. Left or right by where it is on the screen (equal power).
//   - how high (DS-31): by the caller's weight against its group's middle (PITCH): a young one, or a small species of its
//     group, higher and shorter; the biggest a little lower. PITCH.perDouble semitones each time the weight halves,
//     eased so it never passes PITCH.high up (a hatchling: about a fifth up, half again as fast) or PITCH.low down.
//   - never the same twice, never in step: each call a little higher or lower again (LIMITS.semi semitones, a few percent
//     of speed) and louder or softer (LIMITS.loud), and started a moment late (LIMITS.jitter).
//   - never a din: the nearest and rarest first (a kind heard less in the last LIMITS.memory seconds goes before one heard
//     often, as loud); of one herd of a kind (within LIMITS.herdR metres) within LIMITS.herdWin seconds only the nearest
//     LIMITS.herdMost play; the same kind never twice in a breath (LIMITS.breath s: a herd's second call answers the first
//     after it, a call of a kind just heard elsewhere waits for it or, past LIMITS.wait, is let go); one kind at most
//     LIMITS.kindPerMin times in a minute (measured, SM/DINO_SOUND_2.md: by a duck-bill herd that sees hunters about, its
//     warnings alone came 20 to 30 a real minute at 10x, three at once all the time); at most LIMITS.most at once; one too
//     quiet to hear (under HEAR.least) takes no place.
//   - at which speeds: calls play at 1x and 10x only (LIMITS.speeds). A frame that covers more than LIMITS.jump seconds of
//     the run (a skip) plays none.
//   - loading: the engine and the recordings are fetched at the first touch, not before and not holding anything up; a
//     call whose recording is not in yet is let go without a sound or a word (counted as 'loading').
//
//   const S = makeDinoSound({ kinds })      S.heard(calls, { speed, jumped, now, place })   for each frame message
//   S.setSizes(kgByKind)                    each kind's grown weights (one a species), for the groups' middles
//   S.update(eye, right, now)               each drawn frame: the voices' loudness and side as the camera moves
//   S.on / S.volume / S.setOn(v) / S.setVolume(v)   (kept in this browser, localStorage 'dinolab.sound')
//   S.state()   for the rigs: { woken, played, dropped, log }    S.film(on)   record for a film instead of playing
//
// THE HURT CRIES AND THE BREATH (DINO SOUND 3): two more moments of the run, each in its own list in a frame message (`hurts`,
// `breaths`: MOMENT_STRIDE numbers each: x, y, kind, its weight in kg, the animal's id), each made once, when it happens:
//   - hurt: a land animal was struck (bitten, or hit by a horn, a club, a tail) and lived. Its group's hurt cry (GROUPS .hurt;
//     the small mammal and anything without a group stays silent, NO_HURT). It carries as far as the animal's own call (the
//     run's "A call carries", by weight as the calls: carryOf).
//   - breath: a mosasaur, plesiosaur or giant turtle came up and took a breath (never the shark). SEA_BREATH. A quiet sound
//     (its patch is half as loud as the calls), carrying HEAR.breath metres for a 1-tonne swimmer, by weight as the calls:
//     heard near the water, never from the middle of the island. DINO SOUND 4: the list is no longer the run's but the lab's
//     own (breath.js): made on the frame the drawn body breaks the surface, once each time it does, and played on that frame
//     (no jitter, no waiting its turn: if it cannot start then, it is let go), with the one breath of the recording (its
//     patch plays the first of the take's two parts); the next breath of one animal may come LIMITS.breathEvery s after its
//     last, not LIMITS.cryEvery.
//   Each is pitched by the animal's weight as the calls are (a hatchling higher, the biggest lower), plays at 1x and 10x only,
//   and goes through the calls' own rules (chooseCalls), counted apart from the calls (a duck-bill's cries do not use up the
//   duck-bills' calls a minute): the nearest and rarest first, of one kind within LIMITS.herdR only LIMITS.herdMost in
//   LIMITS.herdWin s, never two of a kind in a breath, one kind's cries at most LIMITS.kindPerMin a minute, at most LIMITS.most
//   sounds at once of all of them together. One rule more, for a fight with many blows: one animal's cry (or breath) is not
//   started again while its last one sounds, nor within LIMITS.cryEvery s of its last (chooseMoments: in a hunt the prey is
//   bitten every second or two, and without it a bitten duck-bill cried every 2 s, the herd rule's pace).
//   S.moments(list, 'hurt' | 'breath', { speed, jumped, now, place })   for each frame message's hurts and breaths
//   S.setReach(callReach)   the run's "A call carries" (m, for a 1-tonne animal), from the world message's table
export const PATCH_FILE = './audio/patch.js?v=11';
export const CALL_STRIDE = 6;
// the groups (the game's maker, 2026-12-17: "only a few types for each group"; the groups: SM/rigs/dino-voices/sounds.json),
// each kind's id (species.js) and the patch of its call and its warning
export const GROUPS = {
  bighunter: { kinds: ['tyrant', 'midhunter', 'fisher'], call: 'DINO — BIG HUNTER CALL', warning: 'DINO — BIG HUNTER WARNING', hurt: 'DINO — BIG HUNTER HURT' },
  raptor: { kinds: ['raptor'], call: 'DINO — RAPTOR CALL', warning: 'DINO — RAPTOR WARNING', hurt: 'DINO — RAPTOR HURT' },
  little: { kinds: ['scavenger', 'eggthief', 'mammal'], call: 'DINO — LITTLE ONE CALL', warning: 'DINO — LITTLE ONE WARNING', hurt: 'DINO — LITTLE ONE HURT' },
  duckbill: { kinds: ['duckbill'], call: 'DINO — DUCK-BILL CALL', warning: 'DINO — DUCK-BILL WARNING', hurt: 'DINO — DUCK-BILL HURT' },
  longneck: { kinds: ['longneck'], call: 'DINO — LONG-NECK CALL', warning: 'DINO — LONG-NECK WARNING', hurt: 'DINO — LONG-NECK HURT' },
  horned: { kinds: ['horned', 'clubtail', 'plateback', 'domehead'], call: 'DINO — HORNED CALL', warning: 'DINO — HORNED WARNING', hurt: 'DINO — HORNED HURT' },
  runner: { kinds: ['runner'], call: 'DINO — RUNNER CALL', warning: 'DINO — RUNNER WARNING', hurt: 'DINO — RUNNER HURT' },
  flyer: { kinds: ['flyer'], call: 'DINO — FLYER CALL', warning: 'DINO — FLYER WARNING', hurt: 'DINO — FLYER HURT' },
};
// which calls play which patch: [kind id (species.js), why (0 a male on his ground, 1 a male calling females, 2 a warning,
// 3 a female calling for a male)], made from GROUPS
export const CALL_SOUNDS = Object.values(GROUPS).flatMap((g) => g.kinds.flatMap((kind) => [0, 1, 2, 3].map((why) => ({ kind, why, patch: why === 2 ? g.warning : g.call }))));
// (DINO SOUND 3: the hurt cries and the breath, by kind id; the small mammal stays silent)
export const NO_HURT = ['mammal'];
export const SEA_BREATH = { kinds: ['mosasaur', 'plesio', 'turtle'], breath: 'DINO — SEA BREATH' };
export const HURT_SOUNDS = Object.values(GROUPS).flatMap((g) => g.kinds.filter((kind) => !NO_HURT.includes(kind)).map((kind) => ({ kind, patch: g.hurt })));
export const MOMENT_STRIDE = 5;
// (a moment goes through chooseCalls as a call with its own `why`, counted apart from the calls)
export const WHY_HURT = 10, WHY_BREATH = 11;
export const PATCHES = [...new Set([...CALL_SOUNDS.map((c) => c.patch), ...HURT_SOUNDS.map((c) => c.patch), SEA_BREATH.breath])];
// how a call is heard: full within `near` m; as near / distance beyond; faded to nothing over the last `edge` share of
// how far it carries; under `least` it is not played. `air`: the open air's echo a call keeps, louder in share far off.
export const HEAR = { near: 25, edge: 0.4, least: 0.01, air: 0.6, breath: 150 };
// how far a sound of an animal of `kg` carries, for one that carries `at1t` metres for a 1-tonne animal: as the run's calls
// (behaviour.js callReachOf: weight to the power 0.3, a 7-tonne tyrant about 1.8 times as far)
export const carryOf = (kg, at1t) => at1t * Math.pow(Math.max(0.05, kg) / 1000, 0.3);
export const LIMITS = { most: 3, herdR: 300, herdWin: 4, herdMost: 2, breath: 1.5, stagger: [1.5, 2.2], wait: 2.5, memory: 60, kindPerMin: 8, jitter: 0.12, semi: 0.6, loud: [0.8, 1], speeds: [1, 10], jump: 10, cryEvery: 5, breathEvery: 1.5 };
// how high a caller of `kg` calls against its group's middle `ref` (kg): semitones, up for lighter, down for heavier
export const PITCH = { perDouble: 2, high: 7, low: 3.5 };
export function pitchOf(kg, ref, P = PITCH) {
  if (!(kg > 0) || !(ref > 0)) return 0;
  const x = -P.perDouble * Math.log2(kg / ref);
  return x >= 0 ? P.high * Math.tanh(x / P.high) : P.low * Math.tanh(x / P.low);
}
// each group's middle weight (kg): halfway (by ratio) between its smallest and biggest grown species, so the recording plays
// as recorded for a middling grown one. kgByKind: kind id -> [each species' grown weight]
export function groupMiddles(kgByKind) {
  const out = {};
  for (const [name, g] of Object.entries(GROUPS)) {
    const all = g.kinds.flatMap((k) => kgByKind[k] || []).filter((x) => x > 0); if (!all.length) continue;
    const mid = Math.sqrt(Math.min(...all) * Math.max(...all));
    for (const k of g.kinds) out[k] = mid;
    out[name] = mid;
  }
  // (DINO SOUND 3: the sea animals that breathe, one middle for the three)
  const sea = SEA_BREATH.kinds.flatMap((k) => kgByKind[k] || []).filter((x) => x > 0);
  if (sea.length) { const mid = Math.sqrt(Math.min(...sea) * Math.max(...sea)); for (const k of SEA_BREATH.kinds) out[k] = mid; out.sea = mid; }
  return out;
}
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
// the calls of a frame that are to play, the first chosen first, each with when (delay, s), how loud and how high
//   calls: Float32Array of CALL_STRIDE numbers a call; o: { patchOf(k, why) -> name or null, refOf(k) -> the group's middle
//   kg or 0, place(x, y) -> {x, y, z}, eye {x, y, z}, now (s), recent [{ t, x, y, k, delay }] (calls started lately: kept
//   and trimmed here), playing (how many now), speed, jumped (s of the run this frame covers), rand, stride }
// returns { play: [{ patch, k, x, y, at {x, y, z}, d, r, kg, gain, delay, semi, size, loud }], dropped: { why: count } }
export function chooseCalls(calls, o, L = LIMITS) {
  const rand = o.rand || Math.random, dropped = {}, drop = (w, n = 1) => { dropped[w] = (dropped[w] || 0) + n; };
  const W = o.stride || CALL_STRIDE, out = [], n = calls ? Math.floor(calls.length / W) : 0;
  if (!n) return { play: out, dropped };
  if (!L.speeds.includes(o.speed)) { drop('speed', n); return { play: out, dropped }; }
  if (o.jumped > L.jump) { drop('jump', n); return { play: out, dropped }; }
  const recent = o.recent; while (recent.length && o.now - recent[0].t > L.memory) recent.shift();
  const heardOf = (k) => { let c = 0; for (const q of recent) if (q.k === k) c++; return c; };
  const cand = [];
  for (let i = 0; i < n; i++) {
    const x = calls[i * W], y = calls[i * W + 1], k = calls[i * W + 2], why = calls[i * W + 3], r = calls[i * W + 4], kg = W > 5 ? calls[i * W + 5] : 0;
    const patch = o.patchOf(k, why); if (!patch) { drop('other call'); continue; }
    const at = o.place(x, y), d = Math.hypot(at.x - o.eye.x, at.y - o.eye.y, at.z - o.eye.z), gain = heardGain(d, r);
    if (gain < HEAR.least) { drop('too far'); continue; }
    // (DINO SOUND 3: a hurt cry or a breath is counted apart from its kind's calls: `key`; a call's key is its kind)
    const key = why >= WHY_HURT ? why * 100 + k : k;
    // (the nearest and the rarest first: loudness, less for each time its kind was heard in the last LIMITS.memory s)
    cand.push({ patch, k, key, i, x, y, at, d, r, kg, gain, first: gain / (1 + heardOf(key)) });
  }
  cand.sort((a, b) => b.first - a.first || a.d - b.d);
  let playing = o.playing;
  for (const c of cand) {
    if (playing >= L.most) { drop('most at once'); continue; }
    const kind = recent.filter((q) => q.k === c.key && o.now - q.t <= L.herdWin);
    const herd = kind.filter((q) => Math.hypot(q.x - c.x, q.y - c.y) <= L.herdR);
    if (herd.length >= L.herdMost) { drop('herd'); continue; }
    if (heardOf(c.key) >= L.kindPerMin) { drop('kind a minute'); continue; }
    // (the first of a herd starts within a moment; a second answers it a breath later; a call of a kind just heard elsewhere
    // waits for its breath to pass, or past LIMITS.wait is let go)
    const lastOf = (list) => list.reduce((m, q) => Math.max(m, q.t + q.delay), -Infinity);
    // (DINO SOUND 4: a moment kept to its frame (o.exact: the breath, on the frame the body breaks the surface) starts at once or
    // not at all: never a moment late, never waiting for another's turn)
    const jitter = o.exact ? 0 : rand() * L.jitter;
    let start = 0;
    if (herd.length) start = Math.max(0, lastOf(herd) - o.now) + L.stagger[0] + rand() * (L.stagger[1] - L.stagger[0]);
    const lastKind = lastOf(kind);
    if (lastKind > -Infinity && lastKind + L.breath > o.now + start) start = lastKind + L.breath - o.now;
    if (o.exact && start > 0) { drop('not on its frame'); continue; }
    if (start > L.wait) { drop('same kind in a breath'); continue; }
    const delay = start + jitter;
    const size = o.refOf ? pitchOf(c.kg, o.refOf(c.k)) : 0;
    const semi = size + (rand() * 2 - 1) * L.semi, loud = L.loud[0] + rand() * (L.loud[1] - L.loud[0]);
    out.push({ ...c, delay, semi, size, loud });
    recent.push({ t: o.now, x: c.x, y: c.y, k: c.key, delay });
    playing++;
  }
  return { play: out, dropped };
}
// (DINO SOUND 3) a frame's hurts or breaths that are to play: `list` MOMENT_STRIDE numbers each (x, y, kind, kg, id), `why`
// WHY_HURT or WHY_BREATH; o as chooseCalls (its patchOf knows the moments' why), plus busy (Map: an animal's id -> when its
// last cry or breath stops sounding, s: kept and trimmed here), reachOf(kg, why) -> how far it carries (m), lenOf(patch, semi)
// -> how long it sounds (s). One animal is not started again while its last sounds or within LIMITS.cryEvery s of its last,
// nor twice in one frame; the rest is chooseCalls'. Each played one carries its animal's `id`.
export function chooseMoments(list, why, o, L = LIMITS) {
  const W = MOMENT_STRIDE, n = list ? Math.floor(list.length / W) : 0, ids = [], arr = [];
  if (n && !L.speeds.includes(o.speed)) return { play: [], dropped: { speed: n } };
  if (n && o.jumped > L.jump) return { play: [], dropped: { jump: n } };
  let busy = 0;
  for (const [id, t] of o.busy) if (t <= o.now) o.busy.delete(id);
  for (let i = 0; i < n; i++) {
    const kg = list[i * W + 3], id = list[i * W + 4];
    if (o.busy.has(id) || ids.includes(id)) { busy++; continue; }
    ids.push(id); arr.push(list[i * W], list[i * W + 1], list[i * W + 2], why, o.reachOf(kg, why), kg);
  }
  // (DINO SOUND 4: a breath is kept to the frame it is seen on, and one animal's next breath may come as soon as its last is over
  // (LIMITS.breathEvery, the one breath's length): it comes up again a few seconds later, and its Surface clip rises again)
  const breath = why === WHY_BREATH;
  const r = chooseCalls(Float32Array.from(arr), { ...o, stride: CALL_STRIDE, exact: breath }, L);
  if (busy) r.dropped['still sounding'] = busy;
  for (const c of r.play) { c.id = ids[c.i]; o.busy.set(c.id, o.now + c.delay + (breath ? L.breathEvery : Math.max(L.cryEvery, o.lenOf ? o.lenOf(c.patch, c.semi) : 4))); }
  return r;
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
  for (const c of HURT_SOUNDS) byCall.set(kindNo.get(c.kind) + ':' + WHY_HURT, c.patch);
  for (const kind of SEA_BREATH.kinds) byCall.set(kindNo.get(kind) + ':' + WHY_BREATH, SEA_BREATH.breath);
  const patchOf = (k, why) => byCall.get(k + ':' + why) || null;
  // (each kind's group middle weight, by kind number, once the run's weights are known: setSizes)
  let mids = [];
  const refOf = (k) => mids[k] || 0;
  S.setSizes = (kgByKind) => { const m = groupMiddles(kgByKind); mids = kinds.map((id) => m[id] || 0); };
  // (DINO SOUND 3: how far a hurt cry carries: as the animal's call, the run's "A call carries" for a 1-tonne animal)
  let callReach = 1500;
  S.setReach = (r) => { if (r > 0) callReach = r; };
  const reachOf = (kg, why) => carryOf(kg, why === WHY_BREATH ? HEAR.breath : callReach);
  const busy = new Map();
  const recent = [], voices = new Set(), loaded = new Set();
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
      // (every recording fetched at once, none waited on: each patch plays from when its own is in)
      S.ready = true;
      for (const name of PATCHES) {
        if (!E.PATCH_PRESETS[name]) { console.error('Dino Lab sound: no Sound Lab patch \'' + name + '\' in audio/patch.js (sync it from the Sound Lab: node tools/sync.mjs dino <this lab>/audio/patch.js)'); continue; }
        E.loadPatchClips(ctx, E.PATCH_PRESETS[name]).then(() => loaded.add(name), () => {});
      }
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
  // (how long a patch sounds at a pitch: the engine's own off switch once it is in, else the patch's own length)
  const lenOf = (name, semi) => { const P = E && E.PATCH_PRESETS[name]; if (!P) return 4; return E.patchAutoStopTime(E.voicePatch(P, { semi })) || (P.dur || 4) / Math.pow(2, semi / 12); };
  // (the calls or moments chosen to play: logged, kept for a film, or started)
  function take(r, now) {
    for (const k in r.dropped) S.dropped[k] = (S.dropped[k] || 0) + r.dropped[k];
    for (const c of r.play) {
      S.log.push({ t: now, delay: c.delay, patch: c.patch, k: c.k, kg: Math.round(c.kg * 10) / 10, x: c.at.x, y: c.at.y, z: c.at.z, d: Math.round(c.d), r: Math.round(c.r), gain: +c.gain.toFixed(4), size: +c.size.toFixed(2), semi: +c.semi.toFixed(3), loud: +c.loud.toFixed(3), ...(c.id !== undefined ? { id: c.id } : {}) });
      if (S.log.length > 400) S.log.shift();
      if (S.filming) { const v = { id: nextId++, c, t: now + c.delay, len: E && E.PATCH_PRESETS[c.patch] ? lenOf(c.patch, c.semi) : 4 }; place(v, true); voices.add(v); S.played++; continue; }   // (placed at once: heard from its first frame)
      if (!ctx || ctx.state !== 'running' || !S.ready || !level()) { S.dropped['not heard yet'] = (S.dropped['not heard yet'] || 0) + 1; continue; }
      if (!loaded.has(c.patch)) { S.dropped.loading = (S.dropped.loading || 0) + 1; continue; }
      const v = voice(c, ctx.currentTime + c.delay); if (v) { voices.add(v); S.played++; }
    }
    return r.play;
  }
  const live = (now) => (S.filming ? [...voices].filter((v) => now < v.t + v.len).length : voices.size);
  // a frame message's calls. `now`: the lab's clock in seconds (a film's own); `place(x, y)`: a spot of the run on the land
  S.heard = (calls, { speed, jumped = 0, now, place: where, rand = Math.random } = {}) => {
    if (!calls || !calls.length) return [];
    return take(chooseCalls(calls, { patchOf, refOf, place: where, eye, now, recent, playing: live(now), speed, jumped, rand }), now);
  };
  // (DINO SOUND 3) a frame message's hurts ('hurt') or breaths ('breath'), as S.heard
  S.moments = (list, what, { speed, jumped = 0, now, place: where, rand = Math.random } = {}) => {
    if (!list || !list.length) return [];
    const why = what === 'breath' ? WHY_BREATH : WHY_HURT;
    return take(chooseMoments(list, why, { patchOf, refOf, place: where, eye, now, recent, playing: live(now), speed, jumped, rand, busy, reachOf, lenOf }), now);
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
  S.state = () => ({ woken: S.woken, ready: S.ready, loaded: loaded.size, of: PATCHES.length, on: S.on, volume: S.volume, played: S.played, dropped: { ...S.dropped }, log: S.log.slice() });
  // FILMS (the rigs): nothing is played live; each call is kept on the film's own clock, with every film frame's loudness
  // and side of each call sounding then (filmFrame, after update), and renderFilm renders the film's whole sound with this
  // same engine and these same voices (their echo, loudness and side as here), offline
  let F = null;
  S.film = async (on) => {
    S.filming = !!on; voices.clear(); F = on ? { all: [], frames: [] } : null; if (!on) return;
    if (!E) E = await import(PATCH_FILE);
    // (the recordings in before the film starts, so each call's length is known: decoded by an offline context, no page sound)
    const oc = new OfflineAudioContext(1, 1, 44100);
    for (const name of PATCHES) if (E.PATCH_PRESETS[name]) { await E.loadPatchClips(oc, E.PATCH_PRESETS[name]); loaded.add(name); }
  };
  for (const fn of ['heard', 'moments']) { const f0 = S[fn]; S[fn] = (...a) => { const before = new Set(voices); const r = f0(...a); if (F) for (const v of voices) if (!before.has(v)) F.all.push(v); return r; }; }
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
