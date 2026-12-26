// THE NUMBERS NOBODY HAS DECIDED YET. Every one is a stand-in until the game's maker says; each is read from here and from nowhere else, so an
// answer is a change of one line (tests/carry.test.mjs holds that). What a thing weighs, and what hunger does to a walk, are the Hologram UI
// Lab's own, which he has seen: labs/holo-ui/logic.js (ITEMS, HUNGRY, pace).
export const RULES = {
  // DECIDED 2026-12-25 ("A: as now: about 20 logs"): how much you can carry (the lab's): pounds, and how many kinds of thing side by side
  carry: { pounds: 100, slots: 12 },
  // STAND-IN: what you have on you as you step out of the control room. The game's maker chose "C: nothing: you make your first axe yourself"
  // (2026-12-25): the axe stays here only until an axe can be made, or no tree could be cut
  start: [['axe', 1]],
  // STAND-IN: the three numbers as you step out (0 to 100)
  numbers: { health: 100, drink: 100, food: 100 },
  // STAND-IN: how much of each is gone after one day of the island (half an hour of play). From full: hungry (under 40) after about 24 minutes, and
  // drink under 40 after about 18. Health is shown and nothing lowers it. Hunger slows you, and thirst the same way ("B: the same as hunger: a
  // sign says so, and you walk slower until you drink", 2026-12-25): labs/holo-ui/logic.js paceOf
  aDay: { food: 75, drink: 100 },
  // STAND-IN: what one of each gives when eaten or drunk (the lab's), and a drink at a river or a lake: as much as you can hold
  gives: { berries: 5, skin: 25 }, fresh: 100,
  // DECIDED 2026-12-25, while there is no camp: "Let's just have it on the inventory screen for now": 'none' (the word stands beside the number
  // there). Over the control room's 'door', on the outside, or over your 'partner', and from how far off (metres), are kept for a camp's own place
  hungry: { over: 'none', from: 30 },
  // STAND-IN: when the game saves: this long after something changed, this often while you walk about, and how often it says so (seconds; the first
  // time it always does)
  save: { after: 2, walking: 30, say: 180 },
  // (one more, that is no number: a gathering question's sizes come from the step you are on in the math, mathwood-valley/src/math/gathering.js deal, and
  // never from the tree you stand at; its wood does)
  // STAND-IN: what a tree gives, by how thick it is (metres from its middle to its bark): [this thin, so many logs] to [this thick, so many]
  wood: { thin: [0.15, 2], thick: [1.0, 8] },
  // STAND-IN: the thickest trunk each axe goes through, in metres from its middle to its bark (an axe not named here cuts any). The game's maker, 2026-12-25: "a stone
  // axe only cuts thin trees, and a thick one needs a better axe". A question's numbers have nothing to do with it: they fit the player
  cuts: { axe: 0.35 },
  // STAND-IN: what a boulder gives: so many stones for each piece it breaks into (the island's own number of pieces, by its size). One smaller than `least`
  // or bigger than `most` metres across cannot be split
  stone: { each: 1, least: 1.2, most: 9 },
  // STAND-IN: what a bush gives, by its height in metres: a handful or two
  berries: { small: [1.1, 8], big: [1.7, 16] },
  // STAND-IN: what splits a boulder: the axe you carry, with the same swing (a tool's kind in labs/holo-ui/logic.js ITEMS)
  splits: 'axe',
  // STAND-IN: how many swings with the math off, by how thick the tree is, and by the boulder's size (metres); with the math on it is the question's own count for a tree.
  // berries: seconds the key is held at a bush
  swings: { tree: { small: [0.15, 3], big: [0.8, 6] }, stone: { small: [2, 3], big: [9, 5] }, berries: 1.4 },
  // STAND-IN: does the island stand still while a question is up
  pauses: false,
  // STAND-IN: "Drink" shows by fresh water only once you have room for this much of a drink (0 to 100)
  thirsty: 5,
  // STAND-IN: the map (map.js). small: how far from you the small round one sees, metres; large: what the large one shows: the whole 'island', or the land so many metres
  // round you; animals: are the animals near you marked on the small one; corner: where the small one is, with keys and by touch ('left' or 'right', low down)
  map: { small: 45, large: 'island', animals: false, corner: { keys: 'left', touch: 'right' } },
  // PLANNING AND BUILDING A FENCE (base.js, above.js, build.js, fencesum.js): all of it stands in this one entry
  plan: {
    // STAND-IN: how the jungle looks from above while you plan: 'sunk' (the tall trees sink away, their trunks and crowns left as lines of light), 'light' (the whole island
    // dimmed, and all that matters drawn in light), or 'plain' (nothing done)
    look: 'sunk',
    // STAND-IN: how a fence gets built: you bring wood to the line, and the pieces go up one after another from where you stand, as far as it goes. reach: metres from the line;
    // hold: seconds the key is held with the math off; secs: a piece every so many seconds
    reach: 2.4, hold: 1.4, secs: 0.95,
    // STAND-IN: what a wood fence takes: logs only (a log makes 2 posts or 3 rails, the Hologram UI Lab's sum: plans.js); its rope is left out, for there is no way to make rope yet
    rope: false,
    // STAND-IN: what the question at a fence asks, by how far the child has got (the school guide's scale of their step at the trees: 0 kindergarten, 10 first grade, 20 second): the
    // posts of one side counted, two sides added, all the sides added, posts from a length at one every 2 m, logs from posts and rails (fencesum.js)
    ladder: [[0, 'posts'], [8, 'two'], [18, 'all'], [23, 'length'], [36, 'logs']],
    // STAND-IN: how much of its wood a side gives back when it is taken down: all of it
    back: 1,
    // (and three more that are no number, each where it is done: your partner stands clear and watches while you build (build.js mate); a gate stays as you leave it, and your partner
    // lets themselves through (through.js); a piece that cannot stand where it is planned is not built, and says why (plans.js build))
  },
  // ── WHO YOU ARE AND WHO IS WITH YOU (the slides' two picking pages: cast.js has the people, pick.js the rules, pickpaint.js the page) ──
  who: {
    // STAND-IN: who at the table can be picked, in the order the arrows go: round it. The head researcher (s1) and the one who reports (s2) speak in the test in
    // voices of their own and stay behind
    pick: ['sam', 'mara', 's5', 's4', 's3'],
    // STAND-IN: their names before anyone changes them ("Mara and Sam can be defaults", the game's maker said), the names ready to be tapped, and the most letters in one
    names: { sam: 'Sam', mara: 'Mara', s3: 'Leo', s4: 'Ruth', s5: 'Nia' }, ready: { man: ['Sam', 'Leo', 'Max', 'Ben', 'Kai', 'Eli', 'Omar'], woman: ['Mara', 'Nia', 'Ruth', 'Zoe', 'Ivy', 'Lena', 'Ada', 'June'] }, longest: 12,
    // STAND-IN: the titles, the three the game's maker named, by who has which, and their order from the lowest up. Kept with a person and saved; nothing in the game reads the order yet
    titles: { sam: 'Lab assistant', mara: 'Captain', s3: 'Captain', s4: 'Head researcher', s5: 'Lab assistant', s1: 'Head researcher', s2: 'Lab assistant' }, rank: ['Lab assistant', 'Captain', 'Head researcher'],
    // STAND-IN: what can be changed about someone. tones: the crew kit's own eight (kit/crew.js SKIN_TONES), none of which comes out white, the
    // darkest two a little lighter than the kit's, whose faces can't be made out in this room; heads and hairs: the kit's that fit that body, each one looked at close to (left out:
    // q_short and q_bob, which shine like plastic and show a pale patch at the parting; shortHairToSide, which ends in a straight line over a bare neck: seen from behind, as you are all game, a cap). Not the colour of the hair, and not the clothes: not asked for
    tones: ['#f2d3bd', '#e8bf9f', '#d9a37f', '#c48a62', '#a66d45', '#86522f', '#70432a', '#58351f'],
    heads: { man: ['t2', 't1', 't6', 't10', 't8'], woman: ['t3', 't11', 'captain', 't7', 't5'] },
    hairs: { man: ['crop', 'sidepart', 'curlyShort', 'afro', 'coil', 'buzz'], woman: ['ponytail', 'shortFull', 'braidcrown', 'wavy', 'curlyHead', 'afro', 'q_long'] },
  },
};
