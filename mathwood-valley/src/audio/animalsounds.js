// THE FARM ANIMALS' SOUNDS, AS PLAIN NUMBERS (no page, no Web Audio), shared: the town's own (src/audio/ambience.js, which
// reads every one of them from here: its CLIPS, SOURCES, BURST and AMB are made from these) and Pi Nebula's hens, sheep
// and cows on its planets (pi-nebula/src/planet/animalsounds.js) read the very same. Moved here from ambience.js as they
// were; a test freezes them (tests/animalsounds.test.mjs), so the town sounds exactly as before.
//
//   ANIMAL_CLIPS    the animals' recorded clips (sounds/<name>.ogg|.m4a): each one's level, and for a rare one the seconds
//                   before it may play again
//   ANIMAL_SOURCES  who calls, how often (every: seconds between, at random), the clips [name, weight], how far off it is
//                   heard at all (far: metres from the player), how near it is at full loudness (ref: softer as 1 /
//                   distance past it), its level; the squawk not again within `again` s; the far herd only past `near`
//   COW_BURST       the cows' bursts: the quiet after one, how many answer, how soon after the one before each answer
//                   starts, each cow's own speed for the one moo (a calf's), how loud each call
//   FIRST_COWS      seconds into the ride before the first burst may come
//   CALLS           the ambience's own numbers its clips are played by: the bus's level, the most clips at once and how
//                   much longer the gaps on each tier, the least gap between one call and the next, each clip a touch
//                   faster or slower and louder or softer, the air's dulling of far sounds
//   PANNER          a clip's place in the world: softer as 1 / distance past its `ref` (inverse, this rolloff), out to `max`;
//                   the air's dulling a low-pass this broad (airQ)
//   pickFrom(clips, list, last, now, lastAt, rand, repeat)   a clip from [name, weight] (ambience.js pickClip, over `clips`)
//   burstPlan(most, rand), airCut(d), clipExt(canPlayType)    as ambience.js has always exported them
export const ANIMAL_CLIPS = {
  chicken_hen_clucks: { level: 1 }, chicken_hen_squawk: { level: 1.35 }, chicken_rooster: { level: 0.8, rare: 100 },
  cow_moo_1: { level: 1 }, cow_herd_distant: { level: 1, rare: 70 },
  sheep_baa_1: { level: 0.9 }, sheep_baa_2: { level: 0.9 }, sheep_baa_3: { level: 0.9 },
};

export const ANIMAL_SOURCES = {
  hens:      { every: [5, 12],   far: 34,  ref: 3,  level: 0.8, clips: [['chicken_hen_clucks', 1]] },
  rooster:   { every: [60, 140], far: 120, ref: 6,  level: 1,   clips: [['chicken_rooster', 1]] },
  squawk:    { far: 30, ref: 3, level: 0.75, clips: [['chicken_hen_squawk', 1]], again: 4 },
  sheep:     { every: [9, 22],   far: 75,  ref: 5,  level: 0.85, clips: [['sheep_baa_1', 1], ['sheep_baa_2', 1], ['sheep_baa_3', 1]] },
  cows:      { far: 130, ref: 8, level: 0.95, clips: [['cow_moo_1', 1]] },               // (in bursts: COW_BURST)
  herd:      { every: [70, 160], far: 420, near: 110, ref: 70, level: 0.7, clips: [['cow_herd_distant', 1]] },
};

export const COW_BURST = { quiet: [35, 120], answers: [0, 3], after: [0.5, 3.2], rate: [0.8, 1.15], calf: [1.1, 1.15], loud: [0.55, 1.05] };
export const FIRST_COWS = [8, 25];

export const CALLS = {
  level: 0.55,              // the whole bus into the game's master volume
  voices: { gaming: 7, normal: 6, potato: 3 },   // clips sounding at once at most
  slower: { gaming: 1, normal: 1, potato: 1.6 }, // the gaps between sounds are this much longer
  gap: 0.9,                 // seconds at least between one call starting and the next one's (bursts excepted)
  rate: [0.94, 1.06],       // each clip a touch faster or slower (its pitch with it)
  loud: [0.8, 1.1],         // ... and a touch louder or softer
  air: { from: 25, top: 16000, low: 1800 },   // past `from` m the air dulls a sound: its top falls toward `low` Hz
};
export const PANNER = { model: 'inverse', rolloff: 1, max: 10000, airQ: 0.5 };

// the file kind this browser can play: Ogg Vorbis where it can (Chrome, Firefox, Edge), else AAC in .m4a (Safari)
export function clipExt(canPlayType) {
  try { if (canPlayType && /^(probably|maybe)$/.test(canPlayType('audio/ogg; codecs="vorbis"'))) return '.ogg'; } catch (e) { /* no audio element */ }
  return '.m4a';
}
// a clip from a list of [name, weight]: never one that played last (unless it is the only one, or repeat is true), and
// never a rare one still inside its wait (lastAt: { name: when it last played, seconds }); null if none may play now.
// clips: the table of clips the names are looked up in
export function pickFrom(clips, list, last, now = 0, lastAt = {}, rand = Math.random, repeat = false) {
  const ok = list.filter(([n, w]) => {
    const c = clips[n]; if (!c || !(w > 0)) return false;
    return !(c.rare && lastAt[n] != null && now - lastAt[n] < c.rare);
  });
  // (no clip twice running, but only when another clip of the same weight can stand in for it: a heavy common clip
  // after itself is fine, else every snort would force a whinny and the rare ones would play far more than weighted)
  const lw = (ok.find(([n]) => n === last) || [])[1];
  const twin = lw != null && ok.some(([n, w]) => n !== last && w === lw);
  const fresh = twin && !repeat ? ok.filter(([n]) => n !== last) : ok;
  if (!fresh.length) return null;
  const total = fresh.reduce((a, [, w]) => a + w, 0);
  let r = rand() * total;
  for (const [n, w] of fresh) { r -= w; if (r < 0) return n; }
  return fresh[fresh.length - 1][0];
}
// the top (Hz) the air leaves a sound d metres off: all of it up close, duller and duller further away
export function airCut(d) {
  const A = CALLS.air;
  if (!(d > A.from)) return A.top;
  return Math.max(A.low, A.top * Math.pow(A.from / d, 1.1));
}
// a burst's calls: [{ who: 0 for the one that starts, 1.. for the ones that answer }], n answers at most (the first
// always comes; fewer answer more often than many)
export function burstPlan(most, rand = Math.random) {
  const out = [{ who: 0 }];
  let n = 0; while (n < most && rand() < 0.62) n++;
  for (let i = 1; i <= n; i++) out.push({ who: i });
  return out;
}
