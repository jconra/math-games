// THE PLANETS' HENS, SHEEP AND COWS, HEARD (no three.js, no page: the tests run it in node with a stand-in player). The
// game's maker, 2026-12-01, after the animals' pictures and film: "We should probably use the sounds for the animals too.
// I think they look fine."
//
// MATHWOOD'S OWN SOUNDS AND WAYS, NOTHING ON TOP: its recorded clips (mathwood-valley/sounds/: the hens' clucks, a
// hen's squawk, the rooster, the cows' one moo, the far herd lowing, the sheep's three baas; CC0 and public domain,
// credited in its sounds/CREDITS.md) and its town's way with them (mathwood-valley/src/audio/ambience.js), with its very
// numbers (mathwood-valley/src/audio/animalsounds.js, which the town reads too):
//   - THE HENS: now and then (every 5 to 12 s) a hen within 34 m of her clucks; a hen that starts to run (from her on
//     foot, or from the ship coming down: src/planet/henplan.js) squawks, if she is within 30 m and no squawk in the last
//     4 s; now and then (every 60 to 140 s, never again within 100 s) the rooster crows from a hen within 120 m.
//   - THE SHEEP: one of them within 75 m baas now and then (every 9 to 22 s), never the same baa twice running.
//   - THE COWS CALL IN BURSTS: one cow within 130 m of her moos, and up to three near it (within 45 m) answer, each
//     0.5 to 3.2 s after the one before, overlapping; then they are quiet 35 to 120 s. Every cow says the one moo at its
//     own pitch (its own speed for it, 0.8 to 1.15, kept). From far off (a cow herd 110 to 420 m from her), now and then
//     (every 70 to 160 s, never again within 70 s), the whole herd lowing.
//   - Each from where its animal is (a little over its back: 0.8 m, a cow's 1.3 m, the far herd's 2 m), softer as
//     1 / distance past its own `ref` metres and duller far off (the air takes the top off past 25 m); each clip a touch
//     faster or slower and louder or softer each time; at most a few at once (CALLS.voices, by the quality level:
//     Pi Nebula's low, medium and high as Mathwood's potato, normal and gaming), the gaps longer on low; at least 0.9 s
//     between one call starting and the next (a burst's answers excepted); the bus's own level (CALLS.level) in each
//     clip's volume, so with the HUD's volume as it starts they are as loud as Mathwood's with its own as it starts.
//   - THE DEER MAKE NO SOUND: Mathwood's deer are silent and it has no clip for one.
// Through the game's own sound player (src/sound.js sound.play: no second sound engine), in its 'effects' group (the
// nearest of its groups: the engines', the alarm's and the chime's; 'voices' is people speaking, and the music drops
// under it), muted by the HUD's sound button; nothing before the game is allowed sound (sound.audible), and the clips
// fetched only on a world with that animal (its own few: a hen world never fetches a moo).
//
// WHERE THEY ARE HEARD FROM (hearAnimals): Pi Nebula has no rule yet for a sound outside the ship heard from inside it
// (the hangar alarm is heard in the flown Miner's cockpit because the game's maker asked for that one), so it is asked of
// him; until he says, the animals are heard ONLY WHILE SHE IS OUTSIDE ON FOOT: not from inside the Medic, not from the air.
// While they are not heard their own clocks wait (as Mathwood's stop while its sound is held), and pick up again when she
// steps out.
//
//   const S = makeAnimalSounds({ sound, animal, quality, width, ground, curve, base, ext, rand })   (null: no sound for it)
//   S.update(dt, { herds, at, ears })   each frame: herds (the plan's herds, or null: hidden, the Planet Lab's row Off);
//                       at: where she is ({ x, z }) when the animals may be heard (hearAnimals), else null; ears: the
//                       camera's place ({ x, y, z }: the planet's curve drops a sound as it drops the ground it stands on)
//   S.state()           for rigs: { played, log: [{ t, clip, caller, x, y, z, d, volume, rate, top, ref }], voices, next,
//                       clock, turns: [{ t, heard }] (each time they became heard, or stopped being heard) }
//   CALLERS[animal], clipsOf(animal), hearAnimals({ onFoot, outside }), TIER, GROUP, UP
import { ANIMAL_CLIPS, ANIMAL_SOURCES, COW_BURST, FIRST_COWS, CALLS, PANNER, pickFrom, burstPlan, airCut, clipExt } from '../../../mathwood-valley/src/audio/animalsounds.js';
import { wrapD } from './land.js';

// which of Mathwood's callers each animal is (ANIMAL_SOURCES' names, in its order); the deer: none
export const CALLERS = { hen: ['hens', 'rooster', 'squawk'], sheep: ['sheep'], cow: ['cows', 'herd'], deer: [] };
// Pi Nebula's quality levels as Mathwood's tiers (the most clips at once, how much longer the gaps)
export const TIER = { low: 'potato', medium: 'normal', high: 'gaming' };
export const GROUP = 'effects';
// how far over the ground each sounds from (m): Mathwood's own (ambience.js yAt: 0.8 unless said; a cow 1.3; the far herd 2)
export const UP = { hens: 0.8, rooster: 0.8, squawk: 0.8, sheep: 0.8, cows: 1.3, herd: 2 };
const KEY = 'animal:';   // (the clips' names in the game's sound player)
const MATHWOOD = new URL('../../../mathwood-valley/', import.meta.url).href;

// the clips an animal's callers play (none for the deer)
export function clipsOf(animal) {
  const out = [];
  for (const k of CALLERS[animal] || []) for (const [n] of ANIMAL_SOURCES[k].clips) if (!out.includes(n)) out.push(n);
  return out;
}
// THE RULE FOR NOW (asked of the game's maker): the animals are heard only while she is outside on foot
export function hearAnimals({ onFoot = false, outside = false } = {}) { return !!(onFoot && outside); }

export function makeAnimalSounds({ sound, animal, quality = 'medium', width = 2048, ground = () => 0, curve = 0, base = MATHWOOD, ext = null, rand = Math.random }) {
  const callers = CALLERS[animal] || [];
  if (!sound || !callers.length) return null;
  const tier = TIER[quality] || 'normal', slow = CALLS.slower[tier], most = CALLS.voices[tier], P = width;
  const rr = (a, b) => a + rand() * (b - a);
  const kind = ext || clipExt((n) => { try { return typeof document !== 'undefined' ? document.createElement('audio').canPlayType(n) : ''; } catch (e) { return ''; } });
  let b = String(base); if (!b.endsWith('/')) b += '/';
  for (const name of clipsOf(animal)) sound.load(KEY + name, b + 'sounds/' + name + kind);

  let clock = 0, lastAny = -99, here = null, eye = null, squawkAt = -99;
  const last = {}, lastAt = {}, played = {}, ends = [], log = [], turns = [];
  let heard = false;
  const timers = {};
  for (const k of callers) { const e = ANIMAL_SOURCES[k].every; timers[k] = e ? rr(e[0] * 0.3, e[1] * 0.6) : 0; }
  let cowT = callers.includes('cows') ? rr(FIRST_COWS[0], FIRST_COWS[1]) : Infinity;
  const cowVoice = new WeakMap(), henState = new WeakMap();

  const dist = (p) => Math.hypot(wrapD(p.x - here.x, P), wrapD(p.z - here.z, P));
  // (where a herd's animals stand: their middle, round the repeating ground from the first of them)
  const middle = (H) => { const a = H.deer[0]; let x = 0, z = 0; for (const d of H.deer) { x += wrapD(d.x - a.x, P); z += wrapD(d.z - a.z, P); } return { x: a.x + x / H.deer.length, z: a.z + z / H.deer.length }; };
  // (the copy of the repeating ground nearest her, as it is drawn: over the ground there, dropped by the planet's curve)
  const placeOf = (p, up) => {
    const x = here.x + wrapD(p.x - here.x, P), z = here.z + wrapD(p.z - here.z, P);
    const dd = eye ? (x - eye.x) ** 2 + (z - eye.z) ** 2 : 0;
    return { x, y: ground(p.x, p.z) + up - dd * curve, z };
  };
  const voices = () => { for (let i = ends.length - 1; i >= 0; i--) if (ends[i] <= clock) ends.splice(i, 1); return ends.length; };
  // a clip from a place: false if it can't now (not loaded, too many sounding, too soon after another). o: { force (no
  // gap after the last call), when (s from now), rate, loud, name (this clip, not a pick) } (ambience.js playClip)
  function playClip(key, p, o = {}) {
    const S = ANIMAL_SOURCES[key];
    if (voices() >= most) return false;
    if (!o.force && clock - lastAny < CALLS.gap) return false;
    const list = S.clips.filter(([n]) => sound.has(KEY + n));
    const name = o.name ? (sound.has(KEY + o.name) ? o.name : null) : pickFrom(ANIMAL_CLIPS, list, last[key], clock, lastAt, rand, o.repeat);
    if (!name) return false;
    const rate = o.rate || rr(CALLS.rate[0], CALLS.rate[1]);
    const volume = CALLS.level * (S.level ?? 1) * ANIMAL_CLIPS[name].level * (o.loud ?? rr(CALLS.loud[0], CALLS.loud[1]));
    const at = placeOf(p, UP[key]), d = dist(p), f = airCut(d), when = o.when || 0;
    const h = sound.play(KEY + name, { at, volume, rate, group: GROUP, near: S.ref, far: PANNER.max, rolloff: PANNER.rolloff, top: f < CALLS.air.top ? f : 0, topQ: PANNER.airQ, delay: 0.02 + when });
    if (!h) return false;
    const len = (sound.length(KEY + name) || 1) / rate;
    ends.push(clock + 0.02 + when + len);
    lastAny = clock; last[key] = name; lastAt[name] = clock + when; played[name] = (played[name] || 0) + 1;
    log.push({ t: +(clock + 0.02 + when).toFixed(3), clip: name, caller: key, x: +at.x.toFixed(2), y: +at.y.toFixed(2), z: +at.z.toFixed(2), d: +d.toFixed(1), volume: +volume.toFixed(4), rate: +rate.toFixed(4), top: f < CALLS.air.top ? Math.round(f) : 0, ref: S.ref });
    return { name, len };
  }
  const near = (list, far) => { const out = []; for (const p of list) if (p && dist(p) < far) out.push(p); return out; };
  const any = (list) => (list.length ? list[(rand() * list.length) | 0] : null);
  const due = (k) => { timers[k] -= dt0; if (timers[k] > 0) return false; const e = ANIMAL_SOURCES[k].every; timers[k] = rr(e[0], e[1]) * slow; return true; };
  const retry = (k, s = 3) => { timers[k] = Math.min(timers[k], s); };
  const tryAt = (k, list) => { const p = any(near(list, ANIMAL_SOURCES[k].far)); if (!p || !playClip(k, p)) retry(k); };
  let dt0 = 0;
  // each cow's own speed for the one moo, kept for as long as the cow is about
  const voiceOf = (c) => { let v = cowVoice.get(c); if (v == null) { v = rr(COW_BURST.rate[0], COW_BURST.rate[1]); cowVoice.set(c, v); } return v; };
  // one cow near her starts; a few others near that one answer, each a little after the one before, overlapping
  function cowBurst(cattle) {
    const S = ANIMAL_SOURCES.cows, here_ = near(cattle, S.far);
    if (!here_.length) return false;
    const lead = any(here_);
    const others = here_.filter((c) => c !== lead && Math.hypot(wrapD(c.x - lead.x, P), wrapD(c.z - lead.z, P)) < 45);
    const plan = burstPlan(Math.min(COW_BURST.answers[1], others.length), rand);
    let when = 0;
    for (const step of plan) {
      const c = step.who === 0 ? lead : others.splice((rand() * others.length) | 0, 1)[0];
      if (!c) break;
      if (step.who) when += rr(COW_BURST.after[0], COW_BURST.after[1]);
      const ok = playClip('cows', c, { force: step.who > 0, when, rate: voiceOf(c), loud: rr(COW_BURST.loud[0], COW_BURST.loud[1]), name: 'cow_moo_1' });
      if (!ok) { if (step.who === 0) return false; break; }
    }
    return true;
  }

  return {
    animal,
    update(dt, { herds = null, at = null, ears = null } = {}) {
      clock += dt; dt0 = dt;
      const can = !!(at && herds && sound.audible());
      if (can !== heard) { heard = can; turns.push({ t: +clock.toFixed(3), heard }); }
      if (!can) return;
      here = at; eye = ears;
      const all = []; for (const H of herds) for (const d of H.deer) all.push(d);
      if (animal === 'hen') {
        // a hen that starts to run squawks (one at a time: not again within `again` s)
        for (const c of all) {
          const was = henState.get(c); henState.set(c, c.state);
          if (c.state === 'run' && was && was !== 'run' && clock - squawkAt > ANIMAL_SOURCES.squawk.again && dist(c) < ANIMAL_SOURCES.squawk.far) {
            if (playClip('squawk', c, { force: true })) squawkAt = clock;
          }
        }
        const henDue = due('hens'), roosterDue = due('rooster');
        if (henDue) tryAt('hens', all);
        if (roosterDue) tryAt('rooster', all);
      }
      if (animal === 'sheep' && due('sheep')) tryAt('sheep', all);
      if (animal === 'cow') {
        cowT -= dt;
        if (cowT <= 0) cowT = cowBurst(all) ? rr(COW_BURST.quiet[0], COW_BURST.quiet[1]) * slow : 4;
        // the far herd lowing: from a herd (where its cows stand) 110 to 420 m off (Mathwood's, from its pasture that far)
        if (due('herd')) {
          const S = ANIMAL_SOURCES.herd, far = [];
          for (const H of herds) { const m = middle(H); const d = dist(m); if (d > S.near && d < S.far) far.push(m); }
          const m = any(far);
          if (m) playClip('herd', m); else retry('herd', 10);
        }
      }
    },
    state: () => ({ animal, played: { ...played }, log: log.slice(), voices: ends.filter((e) => e > clock).length, next: { ...Object.fromEntries(Object.entries(timers).map(([k, v]) => [k, +v.toFixed(2)])), ...(Number.isFinite(cowT) ? { cows: +cowT.toFixed(2) } : {}) }, clock: +clock.toFixed(3), turns: turns.slice() }),
  };
}
