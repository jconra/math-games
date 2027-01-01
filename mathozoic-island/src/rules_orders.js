// WHAT YOUR PARTNER DOES WHEN ASKED: the numbers of it, all in one place (orders.js, jobs.js, going.js, next.js, ordersum.js). STAND-IN: nobody has decided it yet; the words after DECIDED are the game's maker's.
export const ORDERS = {
  // DECIDED (2026-12-26): "You could ask them to help or offer to help them with various tasks." What can be asked, in the sheet's order, with the word on it; the orders are "gather, build, keep watch"
  asks: [['what', 'What should I do?'], ['come', 'Come with me'], ['wait', 'Wait here'], ['gather', 'Gather'], ['build', 'Build'], ['watch', 'Keep watch']],
  // (Gather, then what: its word, the things it is, what it needs to hand; `mine`: only while there is somewhere to dig it, ore.js)
  gathers: [{ id: 'wood', word: 'Wood', shows: 'wood', of: ['wood'], tool: 'axe' }, { id: 'stone', word: 'Stones', shows: 'stone', of: ['stone'] }, { id: 'stick', word: 'Sticks, vines', shows: 'stick', of: ['stick', 'vine'] }, { id: 'berries', word: 'Berries', shows: 'berries', of: ['berries'] }, { id: 'ore', word: 'Ore', shows: 'ore', of: ['ore', 'copperore', 'sulfur'], tool: 'pick' }],
  // STAND-IN: how many of a thing they bring in one trip (half of what you can carry, 50 pounds of logs), and how many of it is asked for at a time when nothing at the base says how many are needed
  load: { wood: 10, stone: 10, stick: 10, vine: 10, berries: 20, ore: 5, copperore: 5, sulfur: 5 }, most: { wood: 40, stone: 30, stick: 20, vine: 20, berries: 40, ore: 20, copperore: 20, sulfur: 20 },
  // STAND-IN: how far from the base, or from where they were asked, they look for it, metres; how near an animal may be to where they work (a plant eater; and one that eats meat: `flee`); and how far off a place with ore may be that you have found
  far: 60, room: 3.5, mine: 170,
  // STAND-IN: they have an axe like the best of yours (their own never shows in your pack); how many swings more or fewer than you would take
  swings: 0,
  // STAND-IN: berry bushes left alone for you, the nearest ones to the base
  leaves: 2,
  // metres a second: out to the work, and back with a load; running home from something that hunts
  pace: { out: 2.5, home: 1.7, flee: 5.4, slow: 1.25 },
  // STAND-IN: a meat eater this near them on their job and they run home, metres; and go back to it when it has been this far off for so many seconds
  flee: { at: 15, off: 32, secs: 7, sees: 45 },          // (sees: one that is after them they notice from so far)
  // STAND-IN: the hours it grows dark and is light again (they stop gathering then, unless they were asked in the dark)
  dark: [19.3, 5.6],
  // KEEP WATCH. STAND-IN: how far they see something coming, metres, by day and in the dark; how long between two calls about the same animal, seconds; how far from the lab the best view is looked for
  watch: { sees: 55, dark: 38, again: 45, from: 14.5, to: 24, turn: [2.6, 6] },
  // building: seconds between two pieces, how near your own building they do not go, metres
  build: { piece: 1.15, clear: 5 },
  // A HINT, now and then, from whoever leads (rules.js who.titles; next.js). DECIDED: "if you choose to be the lab assistant and your partner to be captain or something then they would be more inclined to guide you
  // by asking you to do stuff ... if you picked yourself to be captain and them as a lab assistant then they would be receptive to following orders." `on: false` here switches every hint off.
  // STAND-IN: seconds of quiet before the first, and between two (a partner above you; one like you: `alike` times as long; one below you never hints, only warns), how long after one that you have done as they said (`done`), and how long you go another way before they give up leading (`hands`: while yours are at something, a vine or a tree by the way, it counts so much of that; after `short` seconds of it they come and stand by you, and lead on when it is done); how far off they still lead you to iron, and to a tree your axe goes through, metres.
  // The very first steps, till the first axe is made, are told by any partner, one below you too (next.js FIRST)
  // (stuck: so many seconds without anything done towards the next step, and whoever they are tells you what it is, one below you too; stuckMost: later each time, up to so many times as long; again: asked "What should I do?" once more within so many seconds, they say something else)
  // (often: a step said so often in vain makes way for the one after it; slower, slowest: each hint nothing came of makes the quiet so many times as long, up to so much)
  hints: { on: true, first: 17, every: 200, done: 75, alike: 1.8, shows: 7, leads: 9, hands: 0.2, short: 3, ore: 340, wood: 60, beds: 2, soon: 25, often: 2, slower: 1.2, slowest: 2, stuck: 150, stuckMost: 3, again: 90 },
  // WHO IS ABOVE WHOM: STAND-IN: captain above all, lab assistant below all, the rest alike
  ranks: { Captain: 3, 'Head researcher': 3, 'Field guide': 2, Doctor: 2, Engineer: 2, Researcher: 2, 'Lab assistant': 1 },
  // STAND-IN: this near, metres, they stop what they are at and turn to you while you ask
  talks: 7,
  // SMALL HELP NOBODY ASKS FOR. STAND-IN: `full`: how much of your pack is taken before they put some of it away for you (with a crate this near, metres); `hungry`: your food when they hand you berries, how many
  // mends: a piece of the wall that was clawed at, this near you, metres, they mend by themselves by day, out of a crate
  helps: { full: 0.94, crate: 30, hungry: 25, hands: 5, every: 40, mends: 14 },
  // the marker over them says what they are doing: these words
  taps: { far: 14, help: 2.6, ms: 350, px: 14 },          // (a tap on your partner: from so far off, metres; near enough to help them up; no longer than so many thousandths of a second, and moved no more than so many points)
  doing: { wait: 'Waiting here', wood: 'Gathering wood', stone: 'Gathering stones', stick: 'Gathering sticks and vines', berries: 'Picking berries', ore: 'Digging ore', build: 'Building', mend: 'Mending the wall', watch: 'Keeping watch', flee: 'Running home', in: 'Safe at home', night: 'Home till morning', toyou: 'Coming to you', byyou: 'Staying with you', away: 'Getting away', back: 'Going back', home: 'Bringing it home', hurt: "I'm hurt" },
};
export const isDark = (h, R = ORDERS.dark) => h >= R[0] || h < R[1];
export const rankOf = (title) => ORDERS.ranks[title] ?? 2;
