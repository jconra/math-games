// EVERY SLIDE AND EVERY WORD ON THEM, in order: a stand-in until the game's maker has read them. A plain list, so another round can put its own in
// between. What each may have (slidepaint.js draws it):
//   id, big (the slide's title), over (small, above it), lines (short ones under it), steps (numbered, a word or two each), machine: the lab's
//   machine drawn as light beside them
//   sets: the setting it chooses, choices: [{ value, big, small, sign }], sign: a picture drawn from a few lines ('man', 'woman', 'sums', 'none')
//   waits: the last one: it says how far everything behind has come, and what it says once that is done
// Only what the script has: the test opens a wormhole; the machine charges, opens, and is counted down. Nothing of what goes wrong.
export const SLIDES = [
  { id: 'title', over: 'WORMHOLE LAB', big: 'Test 41', lines: ['Today we open a wormhole.'], machine: true },
  { id: 'you', big: 'Who are you today?', sets: 'you', choices: [{ value: 'man', big: 'Sam', small: 'with Mara', sign: 'man' }, { value: 'woman', big: 'Mara', small: 'with Sam', sign: 'woman' }] },
  { id: 'plan', big: "Today's test", steps: ['Charge the capacitors', 'Cool the coils', 'Count down from three', 'Open the wormhole'], machine: true },
  { id: 'math', big: 'Math questions', sets: 'math', choices: [{ value: true, big: 'On', small: 'Work things out', sign: 'sums' }, { value: false, big: 'Off', small: 'Just play', sign: 'none' }] },
  { id: 'ready', waits: true, big: 'Getting the lab ready', then: 'Everything is ready', lines: ['Then we begin.'], thenLines: ['Is everyone?'], machine: true },
];
// (the small words at the foot of a slide, by what the player has: keys and a mouse, or a thumb)
export const HINTS = { keys: 'Click, or press Space', touch: 'Tap to go on', choose: 'Click one', chooseTouch: 'Tap one' };
