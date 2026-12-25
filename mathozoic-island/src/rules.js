// THE NUMBERS NOBODY HAS DECIDED YET. Every one is a stand-in until the game's maker says; each is read from here and from nowhere else, so an
// answer is a change of one line (tests/carry.test.mjs holds that). What a thing weighs, and what hunger does to a walk, are the Hologram UI
// Lab's own, which he has seen: labs/holo-ui/logic.js (ITEMS, HUNGRY, pace).
export const RULES = {
  // STAND-IN: how much you can carry (the lab's): pounds, and how many kinds of thing side by side
  carry: { pounds: 100, slots: 12 },
  // STAND-IN: what you have on you as you step out of the control room
  start: [['axe', 1]],
  // STAND-IN: the three numbers as you step out (0 to 100)
  numbers: { health: 100, drink: 100, food: 100 },
  // STAND-IN: how much of each is gone after one day of the island (half an hour of play). From full: hungry (under 40) after about 24 minutes, and
  // drink under 40 after about 18. Health is shown and nothing lowers it. Drink at nothing does nothing yet but show; only hunger slows you
  aDay: { food: 75, drink: 100 },
  // STAND-IN: what one of each gives when eaten or drunk (the lab's), and a drink at a river or a lake: as much as you can hold
  gives: { berries: 5, skin: 25 }, fresh: 100,
  // STAND-IN: where "Hungry" shows while there is no camp: over the control room's 'door', on the outside (or
  // over your 'partner'), and from how far off (metres)
  hungry: { over: 'door', from: 30 },
  // STAND-IN: when the game saves: this long after something changed, this often while you walk about, and how often it says so (seconds; the first
  // time it always does)
  save: { after: 2, walking: 30, say: 180 },
};
