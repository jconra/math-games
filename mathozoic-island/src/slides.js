// EVERY SLIDE AND EVERY WORD ON THEM, in order: a stand-in until the game's maker has read them. A plain list, so another round can put its own in
// between. What each may have (slidepaint.js draws it):
//   id, big (the slide's title), over (small, above it), lines (short ones under it), steps (numbered, a word or two each), machine: the lab's
//   machine drawn as light beside them
//   picks: 'me' | 'partner': whom the people round the table are asked about (pick.js, pickpaint.js); take: what the one press says; asks: over the names ({me}, {name}: as they are called)
//   sets: the setting it chooses, choices: [{ value, big, small: [lines], sign, colour }], sign: a picture drawn from a few lines (risksigns.js); aside: small, beside the title
//   waits: the last one: it says how far everything behind has come, and what it says once that is done. goes: true: it leaves by itself then, nobody has to press
// Only what the script has: the test opens a wormhole; the machine charges, opens, and is counted down. Nothing of what goes wrong.
// THE ORDER (the game's maker, 2026-12-26: no slide about the math questions, "it should be hidden for now, like a url parameter"; and "if you can select the model at the table then you
// dont need it on the projector"): what the test is comes before anyone is picked, so the people are at the table by then and most of the long work behind is done.
export const SLIDES = [
  { id: 'title', over: 'WORMHOLE LAB', big: 'Test 41', lines: ['Today we open a wormhole.'], machine: true },
  { id: 'plan', big: "Today's test", steps: ['Charge the capacitors', 'Cool the coils', 'Count down from three', 'Open the wormhole'], machine: true },
  // HOW SCARY IT IS (a stand-in: the words; which is chosen to begin with is RULES.scare). What each of them does: main.js scare(), and whoever builds the nights
  { id: 'safety', big: 'Safety briefing', aside: 'How risky is it today?', sets: 'scare', choices: [
    { value: 'friendly', big: 'Friendly', small: ['Always day.', 'Every dinosaur', 'is friendly.'], sign: 'friendly', colour: '#8df0b0' },
    { value: 'adventure', big: 'Adventure', small: ['Day and night.', 'Raptors test', 'your fence.'], sign: 'adventure', colour: '#ffd479' },
    { value: 'scary', big: 'Scary', small: ['Storms at night.', 'A T. rex comes.'], sign: 'scary', colour: '#ff9a8a' }] },
  { id: 'you', big: 'Who are you today?', picks: 'me', take: 'I am {name}', asks: 'What is your name?' },
  { id: 'partner', big: 'Who goes with {me}?', picks: 'partner', take: '{name} goes with me', asks: 'What is your partner called?' },
  { id: 'ready', waits: true, big: 'Getting the lab ready', then: 'Everything is ready', lines: ['Then we begin.'], thenLines: ['Is everyone?'], machine: true },
];
// A SAVED GAME (the game's maker: "the conference room with one slide: Welcome back, Continue or New game; then the white flash takes you back to the island"). {day}: the island's day it was left on
export const BACK = [
  { id: 'back', big: 'Welcome back', sets: 'go', choices: [{ value: 'on', big: 'Continue', small: ['Day {day}'], sign: 'island' }, { value: 'new', big: 'New game', small: ['A fresh start'], sign: 'room' }] },
  { id: 'going', waits: true, goes: true, big: 'Opening the way back', then: 'Opening the way back', lines: ['It goes by itself.'], thenLines: ['Hold on.'], machine: true },
];
// SEVERAL OF THEM, one for each child (save.js): the same slide with a card for each, the one played last first (gamespaint.js draws them), and the going as ever. full: there is room for no more
export const backFor = (games, full = false) => (games.length < 2 ? [...BACK] : [{ id: 'back', big: 'Welcome back', sets: 'go', games: games.slice(0, 7), full, choices: [...games.slice(0, 7).map((g) => ({ value: g.id, big: g.name })), { value: 'new', big: 'New game', small: [] }] }, BACK[1]]);
export const SEVERAL = { day: 'Day {day}', with: 'with {name}', fresh: ['A new island'], full: ['Six are kept.', 'Give one up', 'first.'], ask: ['Give up', "{name}'s island?"], give: 'Give it up', keep: 'Keep it' };
// (the small words at the foot of a slide, by what the player has: keys and a mouse, or a thumb. person: where people are picked)
export const HINTS = { keys: 'Click, or press Space', touch: 'Tap to go on', choose: 'Click one', chooseTouch: 'Tap one', person: 'Click someone', personTouch: 'Tap someone', coming: 'They are just coming in' };
