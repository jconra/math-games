// STEALING A HUNTER'S EGG, IN THE GAME: the numbers of nestraid.js, plain data. What the parents see, smell, hear and do: labs/ecosystem-rt/parentrules.js PARENT, and no number of theirs is typed here.
// DECIDED 2026-12-29 ("it hits you, and the egg is lost"; "one comes to your fence for its egg that night", on Scary only). The numbers are STAND-INS
export const RAID = {
  // a hunter's nest is on your map from this share of how far its parents see: before you are too near
  seen: 0.8,
  // your partner stays so many metres farther off than the parents call from, and goes there so fast (metres a second)
  waits: 3, goes: 2.4,
  // the egg falls from your arms: so fast before you (metres a second); its pieces and the wet lie there so long, and are gone so slowly (seconds)
  falls: 0.7, lies: 40, fades: 3,
  // on Scary, the evening of the day it was taken: when one of its parents comes to your fence, and how many hours it stays
  night: { from: 21, long: 3.5 },
};
