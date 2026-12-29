// THE NUMBERS OF A HUNTER'S NEST AND ITS TWO PARENTS (parents.js has the rules; read too by labs/dino/nests.js and the game). Plain data. Metres and seconds, but where hours are said: hours of the island (75 seconds each).
// DECIDED 2026-12-29: how they are got away: "B: also lure them with meat"; a mistake on Adventure: "B: it hits you, and the egg is lost"; Friendly: they only stand and watch; Scary: they notice sooner, both come, and one comes to
// your fence for its egg that night. "It should be pretty hard to do." The numbers themselves are STAND-INS, every one of this file, and this is their one place
export const PARENT = {
  // EACH KIND, the easiest first. sees: how far by day, before it, in the open; smells: close by, whatever way the wind blows; hears: somebody who walks, who runs
  // looks, warns, comes: somebody so near the NEST (metres) is no more than looked at; is called at; is gone for. gives: with an egg of theirs in your arms, how far from the nest they leave you be
  // drive: how fast it walks at you; spring: from how near its nose is to you it springs, at the most; waits: hours, see THEIR DAY; harm, dash and push are mindrules.js's own
  kinds: {
    raptor:    { sees: 38, smells: 8,  hears: [9, 30],  warns: 24, comes: 15, gives: 46, drive: 2.3, spring: 6, waits: [0.4, 1.6] },
    midhunter: { sees: 46, smells: 10, hears: [10, 34], warns: 29, comes: 19, gives: 54, drive: 2.3, spring: 7, waits: [0.5, 1.8] },
    tyrant:    { sees: 60, smells: 13, hears: [12, 40], warns: 36, comes: 24, gives: 66, drive: 2.2, spring: 8, waits: [0.7, 2.1] },
    fisher:    { sees: 66, smells: 14, hears: [13, 42], warns: 40, comes: 27, gives: 72, drive: 2.3, spring: 8, waits: [0.8, 2.3] },
  },
  // HOW SURE IT IS THAT SOMEBODY IS THERE, 0 to 1 and a little over: it grows by the second with what it sees, smells and hears, and goes down again. gain: a second, for somebody right before its eyes; scary: so much faster there;
  // fades: a second; night: this share of its sight with no light; side, back: of its sight, for somebody beside and behind it; asleep: of its sight, nose, ears; tall: how tall somebody is to the bushes he stands in (metres)
  sure: { gain: 0.42, scary: 1.6, fades: 0.07, night: 0.45, side: 0.55, back: 0.06, asleep: [0, 0.5, 0.6], tall: 1.5, nose: 0.7, ear: 0.8 },
  // from how sure it looks up, calls, comes; and no surer than this of somebody who is farther from the nest than `warns`, than `comes`
  at: { look: 0.14, warn: 0.55, come: 1 }, most: { far: 0.45, near: 0.85 },
  // seconds: it looks at least so long; a call is so long, and the next one after; it stands before it springs so long (crouched: that is the last moment to go); after a blow it steps back so far (metres) and waits so long; so long it stands there still when you have gone
  look: 3, calls: 2.6, again: [7, 12], crouch: 1.5, back: [7, 11], waits: [5, 9], stays: [4, 8], drives: 40,
  // so many metres past where it stops coming before it turns back
  over: 5,
  // THEIR DAY. hours at the nest before it would go off (and `waits`, of each kind, above: so much longer it waits for the other to be back, and then goes all the same: both are away then); hours it is off hunting; how far off it goes for that; night: so much longer at the nest in the dark
  home: [1.6, 3.2], hunt: [2.6, 4.4], off: [75, 130], night: 1.8, thirsty: 0.55, dry: 0.3, hungry: 0.35,
  // what it catches out there feeds it at least this far by the time it goes home, share of all it can hold
  fed: 0.62,
  // hurt under this share of its health it goes home, and stays till it is better; so much of it a day comes back
  hurt: 0.7, mends: 0.9,
  // at the nest: metres from its middle it stands and lies (from its own middle, and its half length more); seconds it stands, walks a few steps, lies
  about: 2.5, stand: [9, 26], lie: [70, 190], lies: 0.35, liesNight: 0.8, legs: 0.5,
  // MEAT: hours are not asked. no farther off than this is it smelt; it lifts its nose so many seconds before it goes; the other one follows so much later, if there is any left; fuller than this it does not go; it eats so many seconds at most, and stands about there so many more before it goes home
  meat: { far: 150, near: 14, wonders: [6, 16], second: [12, 35], full: 0.97, stays: 90, rests: [80, 130] },
  // two are set down only where nobody can see it: so far from everybody; one that died has another in its place after so many days; no older than this share of its life
  unseen: 230, again2: 1, prime: 0.55,
};
// Is it asked of somebody's step: he runs, he walks (metres a second)
export const PACE = { still: 0.3, walks: 2.1, runs: 3.2 };
// how surely somebody is made out, 0 to 1: its eyes (off: how far to one side of its nose he is, radians; light 0 to 1; hid: the share of the distance he is seen from, for the leaves he is in), its nose, its ears
export function sense(R, { d, off = 0, light = 1, hid = 1, v = 0, asleep = false }) {
  const S = PARENT.sure, cl = (x) => Math.max(0, Math.min(1, x)), a = Math.abs(off), way = a < 0.9 ? 1 : a < 1.9 ? 1 - (1 - S.side) * (a - 0.9) : a < 2.6 ? S.side + (S.back - S.side) * (a - 1.9) / 0.7 : S.back;
  const far = R.sees * (S.night + (1 - S.night) * cl(light)) * hid, see = cl(1 - d / Math.max(1, far)) * way * (asleep ? S.asleep[0] : 1), smell = cl(1 - d / R.smells) * S.nose * (asleep ? S.asleep[1] : 1);
  const reach = v < PACE.still ? 0 : v <= PACE.walks ? R.hears[0] * v / PACE.walks : v >= PACE.runs ? R.hears[1] : R.hears[0] + (R.hears[1] - R.hears[0]) * (v - PACE.walks) / (PACE.runs - PACE.walks), hear = reach > 0 ? cl(1 - d / reach) * S.ear * (asleep ? S.asleep[2] : 1) : 0;
  return Math.min(1.4, see + smell + hear);
}
