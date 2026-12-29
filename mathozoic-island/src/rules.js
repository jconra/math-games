// THE NUMBERS NOBODY HAS DECIDED YET. Every one is a stand-in until the game's maker says; each is read from here and from nowhere else, so an
// answer is a change of one line (tests/carry.test.mjs holds that). What a thing weighs, and what hunger does to a walk, are the Hologram UI
// Lab's own, which he has seen: labs/holo-ui/logic.js (ITEMS, HUNGRY, pace).
// A system with many numbers of its own keeps them in a file beside this one, rules_<its name>.js (rules_things.js: what is made of what): the same rule holds for it.
export const RULES = {
  // DECIDED 2026-12-25 ("A: as now: about 20 logs"): how much you can carry (the lab's): pounds, and how many kinds of thing side by side
  carry: { pounds: 100, slots: 12 },
  // DECIDED 2026-12-25 ("C: nothing: you make your first axe yourself"): what you have on you as you step out of the control room. (?give=axe:1 hands you one all the same)
  start: [],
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
  // (games: how many islands are kept side by side, one for each player)
  save: { after: 2, walking: 30, say: 180, games: 6 },
  // (one more, that is no number: a gathering question's sizes come from the step you are on in the math, mathwood-valley/src/math/gathering.js deal, and
  // never from the tree you stand at; its wood does)
  // STAND-IN: what a tree gives, by how thick it is (metres from its middle to its bark): [this thin, so many logs] to [this thick, so many]
  // (2 to 8 until 2026-12-27; a trunk half a metre through and fifteen metres tall is five or six logs, and a wall round the lab has to be an afternoon's work and not a week's)
  wood: { thin: [0.15, 3], thick: [1.0, 12] },
  // DECIDED 2026-12-26 ("B: as now: up to the middle tree. About half the trees where you land can be cut"): the thickest trunk each axe goes through, in metres from its middle to its bark (an axe not named here cuts any). The game's maker, 2026-12-25: "a stone
  // axe only cuts thin trees, and a thick one needs a better axe". A question's numbers have nothing to do with it: they fit the player
  cuts: { axe: 0.35 },
  // STAND-IN: what a boulder gives: big stones, by its size: [this many metres across, so many] to [this many, so many]; and a few small ones, so many for each piece it breaks into
  // (the island's own number of pieces, by its size). One smaller than `least` or bigger than `most` metres across cannot be split
  stone: { rocks: { small: [1.2, 2], big: [8, 10] }, each: 0.35, least: 1.2, most: 9 },
  // STAND-IN: what a bush gives, by its height in metres: a handful or two
  berries: { small: [1.1, 8], big: [1.7, 16] },
  // STAND-IN: what splits a boulder, and digs ore: a pick, with its own blow (a tool's kind in labs/holo-ui/logic.js ITEMS). Until 2026-12-27 the axe did
  splits: 'pick',
  // STAND-IN: how many swings with the math off, by how thick the tree is, and by the boulder's size (metres); with the math on it is the question's own count for a tree.
  // berries: seconds the key is held at a bush. iron: an iron axe or an iron pick takes this share of the swings (its tier in ITEMS is 2). site: at a place where ore is dug, always so many
  swings: { tree: { small: [0.15, 3], big: [0.8, 6] }, stone: { small: [2, 3], big: [9, 5] }, site: { small: [0, 6], big: [1, 6] }, berries: 1.4, iron: 0.5 },
  // STAND-IN: how scary a new game is unless somebody says otherwise on the safety briefing: 'friendly', 'adventure' or 'scary' (save.js SCARES)
  scare: 'adventure',
  // STAND-IN: does the island stand still while a question is up
  pauses: false,
  // STAND-IN: "Drink" shows by fresh water only once you have room for this much of a drink (0 to 100)
  thirsty: 5,
  // STAND-IN: the map (map.js). small: how far from you the small round one sees, metres; large: what the large one shows: the whole 'island', or the land so many metres
  // round you (DECIDED 2026-12-26, "C: it fills in as you walk: dark at first, and each place you have been to stays on it"); animals: are the animals near you
  // marked on the small one (DECIDED 2026-12-26: "A: as now: none on the map; you find them with your eyes and ears", "It seems like this could be an upgrade you can get"); corner: where the small one is, with keys and by touch ('left' or 'right', low down).
  // seen: STAND-IN: what of the island is known from where you stand: round: metres, all of it near you and less and less out to there; high: so many times as far over what lies lower, from high open ground
  map: { small: 45, large: 'island', seen: { round: 75, high: 3 }, animals: false, corner: { keys: 'left', touch: 'right' } },
  // PLANNING AND BUILDING A FENCE (base.js, above.js, build.js, fencesum.js): all of it stands in this one entry
  plan: {
    // DECIDED 2026-12-26 ("A: as now: the tall trees sink out of the way, and a ring of light stays where each trunk stands"): how the jungle looks from above while you plan: 'sunk' (the tall trees sink away, their trunks and crowns left as lines of light), 'light' (the whole island
    // dimmed, and all that matters drawn in light), or 'plain' (nothing done)
    look: 'sunk',
    // DECIDED 2026-12-26 ("A: as now: one piece after another from where you stand, as far as your wood goes"): how a fence gets built: you bring wood to the line, and the pieces go up one after another from where you stand, as far as it goes. reach: metres from the line;
    // hold: seconds the key is held with the math off; secs: a piece every so many seconds
    reach: 2.4, hold: 1.4, secs: 0.95,
    // STAND-IN: what a wood fence takes: logs only (a log makes 2 posts or 3 rails, the Hologram UI Lab's sum: plans.js); its rope is left out, for there is no way to make rope yet
    rope: false,
    // DECIDED 2026-12-26 ("A: all five, in this order (as now)"): what the question at a fence asks, by how far the child has got (the school guide's scale of their step at the trees: 0 kindergarten, 10 first grade, 20 second): the
    // posts of one side counted, two sides added, all the sides added, posts from a length at one every 2 m, logs from posts and rails (fencesum.js)
    ladder: [[0, 'posts'], [8, 'two'], [18, 'all'], [23, 'length'], [36, 'logs']],
    // STAND-IN: how much of its wood a side gives back when it is taken down: all of it
    back: 1,
    // (and three more that are no number, each where it is done: your partner stands clear and watches while you build (build.js mate); a gate stays as you leave it, and your partner
    // lets themselves through (through.js); a piece that cannot stand where it is planned is not built, and says why (plans.js build))
  },
  // ── WHAT YOU PICK UP AND WHAT YOU MAKE OF IT (parts.js, made.js, loose.js, craft.js, makesum.js): all of it stands in this one entry. Each letter is one of the choices
  // the game's maker has been shown (the Hologram UI Lab's "Making" window has them side by side); the word in the address that tries another is said with it ──
  make: {
    // DECIDED 2026-12-26 ("B: a glint of light runs over it every few seconds"): how a thing on the ground shows that it can be taken (?lies=): 'A' by its sign only, once you stand by it; 'B' a glint of light runs over it now and then; 'C' its wire
    // rises off it as you come near
    lies: 'B',
    // DECIDED 2026-12-26 ("B: it goes up the beam at once, and you can keep walking"): what E does at it (?pick=): 'A' you step up, bend down and touch it, and it goes up the beam; 'B' it goes up the beam at once and you keep walking
    pick: 'B',
    // DECIDED 2026-12-26 ("C: one stone, one stick and two vines to tie it"): what the first axe is made of (?made=): 'A' two stones make a sharp stone for your fist, and that, a stick and two vines an axe; 'B' a stone and a stick;
    // 'C' a stone, a stick and two vines (labs/holo-ui/recipes.js SETS)
    set: 'C',
    // DECIDED 2026-12-26 ("B: with your hands: you kneel, lay the parts on the ground, set the stone and wind the vines round it"): how making looks (?make=): 'A' on the screen, a page beside what you carry; 'B' with your hands, down on one knee; 'C' out of the air
    way: 'B',
    // DECIDED 2026-12-26 ("A: yes, like these"): what is asked when you make something: 'A' the Hologram UI Lab's draft ladder (labs/holo-ui/making.js), at the step the child is on at the trees. makesum.js is
    // the one place that asks it
    asks: 'A',
    // DECIDED 2026-12-28 ("B: only 'Needs an axe'; what it takes is found by pressing C"): what a tree or a boulder says while you carry no axe (?tells=): 'A' that it needs an axe, and what the axe still wants; 'B' "Needs an axe" and no more; 'C' "Needs an axe" and over
    // it the axe's own wire, the parts you have bright and the others faint
    tells: 'B',
    // what is made with your hands, wherever you kneel: only what has a use. (What each takes: rules_things.js RECIPES, but the axe, which is the lab's)
    things: ['handaxe', 'axe', 'pick', 'spear', 'rope', 'net', 'torch'],
    // STAND-IN: the thickest trunk the sharp stone of set A goes through, as `cuts` says it for an axe; null: none, and it splits nothing either
    sharp: null,
    // STAND-IN: the key that starts making wherever you stand; by touch it is "Make" beside "Carrying" in your pack. (A tree's or a boulder's own sign offers it too, once you have the parts)
    key: 'KeyC',
    // STAND-IN: an animal this long, nose to tail, coming this near ends the kneeling, both in metres: big enough to knock you over. The parts go back in the pack
    animal: { long: 2.5, near: 5 },
    // STAND-IN: where there is room to kneel: how much the ground under you and under the parts may rise or fall, metres, and how far you step to find such a place
    room: { rise: 0.16, step: 2.4 },
  },
  // ── WHO YOU ARE AND WHO IS WITH YOU (the slides' two picking pages: cast.js has the people, pick.js the rules, pickpaint.js the page) ──
  who: {
    // DECIDED 2026-12-26 ("A: as now: those two stay behind and cannot be picked"): who at the table can be picked, in the order the arrows go: round it. The head researcher (s1) and the one who reports (s2) speak in the test in
    // voices of their own and stay behind
    pick: ['sam', 'mara', 's5', 's4', 's3'],
    // STAND-IN: their names before anyone changes them ("Mara and Sam can be defaults", the game's maker said), the names ready to be tapped, and the most letters in one
    names: { sam: 'Sam', mara: 'Mara', s3: 'Leo', s4: 'Ruth', s5: 'Nia' }, ready: { man: ['Sam', 'Leo', 'Max', 'Ben', 'Kai', 'Eli', 'Omar'], woman: ['Mara', 'Nia', 'Ruth', 'Zoe', 'Ivy', 'Lena', 'Ada', 'June'] }, longest: 12,
    // DECIDED 2026-12-26 ("a longer list, one each: field guide, captain, doctor, engineer, lab assistant"). STAND-IN: who has which, by how each looks: the two in field clothes are the
    // guide and the captain, the oldest of those in lab coats the doctor. Nobody changes a title by picking; nothing in the game reads them yet
    titles: { sam: 'Field guide', mara: 'Captain', s4: 'Doctor', s3: 'Engineer', s5: 'Lab assistant', s1: 'Head researcher', s2: 'Researcher' },
    // STAND-IN: what can be changed about someone. tones: the crew kit's own eight (kit/crew.js SKIN_TONES), none of which comes out white, the
    // darker four lighter and less orange than the kit's, whose faces can't be made out in this room (2026-12-27: skin at its darkest gives back about an eighth of what the lightest does; it gave a sixteenth); heads and hairs: the kit's that fit that body, each one looked at close to (left out:
    // q_short and q_bob, which shine like plastic and show a pale patch at the parting; shortHairToSide, which ends in a straight line over a bare neck: seen from behind, as you are all game, a cap; wavy, whose outline is a folded sheet's and which stands off the temples and ears). Not the clothes: not asked for
    tones: ['#f2d3bd', '#e8bf9f', '#d9a37f', '#c48a62', '#ac7551', '#976545', '#83573e', '#714b37'],
    // DECIDED 2026-12-28 ("yes, a row of hair colours under the hair, to pick from like the skin"): tints. STAND-IN: which: black, dark brown, brown, auburn, red, dark blond, blond, grey, white, and two to play with. Brows and beard go with it
    tints: ['#17110d', '#2e1f15', '#513424', '#5e2d1e', '#8a4830', '#97744e', '#d2b188', '#8f8a84', '#d9d6cf', '#3d69a3', '#c8688f'],
    heads: { man: ['t2', 't1', 't6', 't10', 't8'], woman: ['t3', 't11', 'captain', 't7', 't5'] },
    hairs: { man: ['crop', 'sidepart', 'curlyShort', 'afro', 'coil', 'buzz'], woman: ['ponytail', 'shortFull', 'braidcrown', 'curlyHead', 'afro', 'q_long'] },
  },
};
