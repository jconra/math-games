// THE PETS HEARD (PETS 5). The game's maker, 2026-12-15: "Most cats are pretty quite and they all basically sound the
// same. but a inquisitive meow would be nice. I defiantly don't want dogs barking a lot. Just a couple happy barks (one
// big and one small) would probably do it, also maybe some panting and/or foot steps for dogs." And 2026-12-16, from
// PETS 4's takes: both meows B and C ("Can we have both?"), the purr B ("deeper and slower"), the small dogs' bark A ("a
// quick yip"), the big dogs' bark B (the file bark_big_E: "a shorter woof"), paws A for cats and small dogs ("Just make
// sure it's not too loud") and A for the big dogs; the panting made again in the Sound Lab ("super repetitive and low").
//
// SOFT AND RARE, all from where the pet is and softer with distance, under the HUD's volume and mute (src/sound.js: its
// 'effects' group; nothing before the page is touched). Plain rules, no three.js and no page: the tests run it with a
// stand-in player (tests/petsounds.test.mjs).
//   - A CAT near the player (MEOW.near) meows now and then: each cat on its own clock (MEOW.every), meow B or C at random,
//     never two meows within MEOW.gap of each other (so two cats never meow in step); a cat asleep does not.
//   - A CAT PURRS while it is petted, and while it rests very close to the player (PURR.near), the Sound Lab's purr B,
//     faded in and out; one purr at a time, the nearest.
//   - A DOG BARKS ONCE, rarely: each dog on a long clock of its own (BARK.every) while the player is near, and once now
//     and then as it is petted (BARK.petted of the times); never within BARK.gap of any other bark, so never a barking
//     dog and never two dogs answering each other.
//   - A DOG PANTS for a few seconds (PANT.secs) once it stops after trotting, dashing or bounding at least PANT.ran
//     seconds, when it is within PANT.near of the ears; one at a time; quiet. PETS 7 (the game's maker on take A, "Four
//     puffs a second, soft and dark ... Slower than this might actually be better"): A's own sound slower, the Sound
//     Lab's take D (3 in-and-outs a second) for the small dogs and E (2.5) for the big ones. PETS 8 (the game's maker on
//     D and E: "I think the speed is fine, but it doesn't sound right. It sounds too scratchy. It needs to be more
//     breathy"): the same speeds, the sound made again, take H (between F, smooth and dark, and G, airy): the in and out
//     breaths swelling and fading into each other, never silent, a little soft air above.
//   - PAWS on the deck as each of the pet's drawn feet lands (the walking, trotting, bounding clips' own landings,
//     src/pets/legs.js landsOf, passed in as `landed`), for small (cats and the small dogs) and big; quiet, about 11 dB
//     under the crew's own steps at the same distance (SM/PETS_5.md); only the nearest few pets (PAWS.most).
//   - every sound's level and pitch a little different each time: a clip played a touch faster or slower (its pitch with
//     it) and louder or softer; a paw's `tone` knob turned a little (as src/footsteps.js does the crew's steps).
//
//   const S = makePetSounds({ sound, rand, base })
//   S.update(dt, { pets, ears, player, quality })   each frame, after the pets have moved and been posed:
//     pets: [{ no, kind ('cat' | 'dog'), small (paws: the cats and the small dogs), pos { x, y, z }, awake, resting,
//            running (trotting, dashing or bounding just now), petted (being petted: 'pose' | 'come' | null), petNew
//            (its petting began this frame), call (a dog barks or a cat meows now, wherever the player is: one met
//            out on a world, a treat just picked up, PETS 6), landed (paws that landed this frame) }]
//     ears: the camera's place { x, y, z }; player: where the player stands { x, y, z } (or null: not on their feet)
//   S.state()   for the rigs: { played, by: { kind: count }, log: [{ t, k, no, d, volume, rate }] }
//   S.stopAll()
import { sound as gameSound } from '../sound.js';

export const PET_CLIPS = { meow: ['meow_B', 'meow_C'], barkSmall: 'bark_small_A', barkBig: 'bark_big_E' };
export const PET_PATCHES = { purr: 'PET — PURR B', pawSmall: 'PET — PAW SMALL A', pawBig: 'PET — PAW BIG A', pant: 'PET — PANT H BIG', pantSmall: 'PET — PANT H SMALL', pantTakes: ['PET — PANT A', 'PET — PANT B', 'PET — PANT C', 'PET — PANT D', 'PET — PANT E', 'PET — PANT F SMALL', 'PET — PANT F BIG', 'PET — PANT G SMALL', 'PET — PANT G BIG', 'PET — PANT H SMALL', 'PET — PANT H BIG'] };
// HOW LOUD (the volume given to the player, before the group and the HUD's volume), from offline renders and the clips'
// own levels (SM/PETS_5.md): with the HUD as it starts, a pet by the player heard from the camera behind them at about
// a meow -32 dB, a bark -33, the purr -40, the panting -44; a paw -56 (small) and -54 (big), against the crew's metal
// step's -44 at the same distance: 11 to 12 dB under it
export const PET_LEVEL = { meow: 0.3, barkSmall: 0.5, barkBig: 0.41, purr: 0.33, pant: 0.083, pawSmall: 0.29, pawBig: 0.25 };
// from where: full within `near` m of the ears (the camera is about 3 m behind the player), softer as 1 / distance past it
// (rolloff), not heard past `far`; each a little over the floor (m): a voice from the head, a paw from the floor
export const PET_HEARD = { near: 3, rolloff: 1, far: 14, up: { cat: 0.25, dog: 0.45, paw: 0.03 } };
export const MEOW = { near: 4.5, every: [40, 110], first: [8, 40], gap: 4, rate: [0.94, 1.06], loud: [0.8, 1.05] };
export const PURR = { near: 1.2, fadeIn: 0.6, fadeOut: 0.8, linger: 1.5, most: 40 };
export const BARK = { near: 9, every: [150, 420], first: [40, 160], gap: 30, petted: 0.5, rate: [0.95, 1.05], loud: [0.85, 1.05] };
export const PANT = { ran: 2, secs: [3, 6], near: 6, fadeIn: 0.25, fadeOut: 0.6 };
export const PAWS = { near: 8, most: { low: 1, medium: 2, high: 3 }, tone: 0.5, loud: [0.8, 1.05] };

const DIR = new URL('../../assets/sound/pets/', import.meta.url).href;
const KEY = 'pet:';
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function makePetSounds({ sound = gameSound, rand = Math.random, base = DIR } = {}) {
  const rr = (r) => r[0] + rand() * (r[1] - r[0]);
  for (const n of [...PET_CLIPS.meow, PET_CLIPS.barkSmall, PET_CLIPS.barkBig]) sound.load(KEY + n, base + n + '.mp3');
  let clock = 0, lastMeow = -99, lastBark = -99, played = 0;
  const by = {}, log = [], own = new Map();
  let purr = null, pant = null;
  const mine = (P) => { let o = own.get(P.no); if (!o) own.set(P.no, (o = { meowAt: clock + rr(MEOW.first), barkAt: clock + rr(BARK.first), ran: 0, pantUntil: -1, pawN: 0 })); return o; };
  const at = (P, up) => ({ x: P.pos.x, y: P.pos.y + up, z: P.pos.z });
  const note = (k, P, ears, volume, rate = 1) => { played++; by[k] = (by[k] || 0) + 1; log.push({ t: +clock.toFixed(2), k, no: P.no, d: +dist(P.pos, ears).toFixed(1), volume: +volume.toFixed(3), rate: +rate.toFixed(3) }); if (log.length > 200) log.splice(0, log.length - 200); };
  const heard = { near: PET_HEARD.near, rolloff: PET_HEARD.rolloff, far: PET_HEARD.far, group: 'effects' };
  function clip(k, name, P, ears, level, R, L) {
    const rate = rr(R), volume = level * rr(L);
    const h = sound.play(KEY + name, { at: at(P, PET_HEARD.up[P.kind]), volume, rate, ...heard });
    if (h) note(k, P, ears, volume, rate);
    return !!h;
  }
  function stopDrone(D, fade) { if (D && D.h) D.h.stop(fade); return null; }
  return {
    update(dt, { pets = [], ears = null, player = null, quality = 'medium' } = {}) {
      clock += dt > 0 ? dt : 0;
      const can = !!ears && (!sound.audible || sound.audible());
      // ── the paws: the nearest few pets walking near the ears ──
      const walking = [];
      for (const P of pets) {
        const o = mine(P);
        // (how long it has been running, for the panting after)
        if (P.kind === 'dog') {
          if (P.running) { o.ran += dt; o.pantUntil = -1; }
          else { if (o.ran >= PANT.ran && o.pantUntil < 0) o.pantUntil = clock + rr(PANT.secs); o.ran = 0; }
        }
        if (can && P.landed > 0 && dist(P.pos, ears) < PAWS.near) walking.push(P);
      }
      if (!can) { purr = stopDrone(purr, 0.3); pant = stopDrone(pant, 0.3); return; }
      walking.sort((a, b) => dist(a.pos, ears) - dist(b.pos, ears));
      const most = PAWS.most[quality] ?? PAWS.most.medium;
      for (let i = 0; i < walking.length && i < most; i++) {
        const P = walking[i], small = P.small, level = small ? PET_LEVEL.pawSmall : PET_LEVEL.pawBig;
        const volume = level * rr(PAWS.loud);
        const h = sound.patch(small ? PET_PATCHES.pawSmall : PET_PATCHES.pawBig, { at: at(P, PET_HEARD.up.paw), volume, values: { tone: (rand() * 2 - 1) * PAWS.tone }, ...heard });
        if (h) note(small ? 'pawSmall' : 'pawBig', P, ears, volume);
      }
      // ── voices: only with the player on their feet near ──
      let purrP = null, purrD = Infinity, pantP = null, pantD = Infinity;
      for (const P of pets) {
        const o = mine(P), near = player && Math.abs(player.y - P.pos.y) < 1 ? flat(player, P.pos) : Infinity;
        if (P.kind === 'cat') {
          if (P.awake && near < MEOW.near && clock >= o.meowAt && clock - lastMeow >= MEOW.gap) {
            const name = PET_CLIPS.meow[rand() < 0.5 ? 0 : 1];
            if (clip('meow', name, P, ears, PET_LEVEL.meow, MEOW.rate, MEOW.loud)) lastMeow = clock;
            o.meowAt = clock + rr(MEOW.every);
          }
          // (a call: one met out on a world, a treat just picked up, heard from where it waits (PETS 6))
          else if (P.call && clock - lastMeow >= MEOW.gap) { if (clip('meow', PET_CLIPS.meow[rand() < 0.5 ? 0 : 1], P, ears, PET_LEVEL.meow, MEOW.rate, MEOW.loud)) lastMeow = clock; }
          const purring = P.petted === 'pose' || (P.resting && near < PURR.near);
          if (purring) o.purrTill = clock + PURR.linger;
          if ((o.purrTill || -1) > clock && near < Infinity && near < purrD) { purrD = near; purrP = P; }
        } else {
          const small = P.small;
          const bark = (why) => { if (clip(why, small ? PET_CLIPS.barkSmall : PET_CLIPS.barkBig, P, ears, small ? PET_LEVEL.barkSmall : PET_LEVEL.barkBig, BARK.rate, BARK.loud)) lastBark = clock; };
          if (P.petNew && clock - lastBark >= BARK.gap && rand() < BARK.petted) bark('barkPetted');
          else if (P.call && clock - lastBark >= 5) bark('bark');
          else if (P.awake && !P.petted && near < BARK.near && clock >= o.barkAt) {
            if (clock - lastBark >= BARK.gap) bark('bark');
            o.barkAt = clock + rr(BARK.every);
          }
          if (o.pantUntil > clock && !P.running && dist(P.pos, ears) < PANT.near) { const d = dist(P.pos, ears); if (d < pantD) { pantD = d; pantP = P; } }
          else if (o.pantUntil >= 0 && o.pantUntil <= clock) o.pantUntil = -1;
        }
      }
      // ── the purr and the panting: one of each at a time, the nearest; moved as the pet moves ──
      if (purr && (!purrP || purr.no !== purrP.no || !purr.h.on)) purr = stopDrone(purr, PURR.fadeOut);
      if (purrP && !purr) { const h = sound.patch(PET_PATCHES.purr, { at: at(purrP, PET_HEARD.up.cat), volume: PET_LEVEL.purr, fade: PURR.fadeIn, most: PURR.most, ...heard }); if (h) { purr = { no: purrP.no, h }; note('purr', purrP, ears, PET_LEVEL.purr); } }
      else if (purr && purrP) purr.h.move(at(purrP, PET_HEARD.up.cat));
      if (pant && (!pantP || pant.no !== pantP.no || !pant.h.on)) pant = stopDrone(pant, PANT.fadeOut);
      if (pantP && !pant) { const left = own.get(pantP.no).pantUntil - clock; const h = sound.patch(pantP.small ? PET_PATCHES.pantSmall : PET_PATCHES.pant, { at: at(pantP, PET_HEARD.up.dog), volume: PET_LEVEL.pant, fade: PANT.fadeIn, most: left + PANT.fadeOut + 0.5, values: { tone: (rand() * 2 - 1) * 0.5 }, ...heard }); if (h) { pant = { no: pantP.no, h }; note('pant', pantP, ears, PET_LEVEL.pant); } }
      else if (pant && pantP) pant.h.move(at(pantP, PET_HEARD.up.dog));
    },
    stopAll() { purr = stopDrone(purr, 0.2); pant = stopDrone(pant, 0.2); },
    state: () => ({ played, by: { ...by }, log: log.slice(-80), purr: purr ? purr.no : null, pant: pant ? pant.no : null, clock }),
  };
}
