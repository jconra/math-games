// WHAT THERE IS TO GATHER, MAKE AND BUILD, AND WHAT EACH TAKES: the whole upgrade tree in one table, plain data and nothing drawn. tests/things.test.mjs walks it from empty hands to
// the way home: everything can be reached, everything is of use, and weights add up. Every number here is a STAND-IN until the game's maker says (the order of things is his: spear,
// axe, bow, rifle, gauss gun; workbench, smelter, fabricator; hand crank, water wheel, solar; wood, stone, metal, electric fences). goods.js puts the new things in the lab's tables.
//   GOODS       the new things (labs/holo-ui/logic.js ITEMS and recipes.js NEW have the rest)      FROM   where each raw thing comes from, and with what tool
//   RECIPES     what is made where: { id, at: 'hand' | 'bench' | 'smelter' | 'fabricator', of: { id: n }, gives, burns: [id, how many come out of one] }
//   BUILDINGS   what is placed from above (P): { name, foot: [wide, deep] metres, of, after: the machine that must stand first, makes | uses: power, holds: pounds, by, does }
//   FENCES      what a piece of fence (2 metres) takes, tier by tier      LAB   what the cut lab has already, and the power each uses
//   WORTH       one thing doing another's work: a big stone is worth three small ones, in anything that asks for `rock`
// POWER is counted in whole ones (a "one" is 100 watts, for the older child's sums): one budget for the whole base, made against used, no wires.
export const GOODS = {
  rock: { name: 'Big stone', lb: 12, does: 'Stone walls and the smelter. Worth 3 small stones.' },
  copperore: { name: 'Copper ore', lb: 8, does: 'Goes to the smelter for copper.' },
  sulfur: { name: 'Sulfur', lb: 4, does: 'The powder in a cartridge.' },
  iron: { name: 'Iron bar', lb: 5, does: 'Better tools, and machines.' },
  copper: { name: 'Copper bar', lb: 5, does: 'Wire for anything that runs on power.' },
  board: { name: 'Board', lb: 1, does: 'Machines and better building.' },
  pick: { name: 'Stone pick', lb: 5, does: 'Splits boulders and digs ore.', use: 'hold', tool: 'pick', tier: 1, one: true },
  ironpick: { name: 'Iron pick', lb: 6, does: 'Digs twice as much ore.', use: 'hold', tool: 'pick', tier: 2, one: true },
  // (2027-01-01, the game's maker: "something like a machete, that could also be used for fighting a dinosaur": clear.js. STAND-IN: what it takes)
  machete: { name: 'Machete', lb: 3, does: 'Cuts bushes. Fights hunters.', use: 'hold', tool: 'machete', tier: 1, one: true },
  bow: { name: 'Bow', lb: 2, does: 'Shoots arrows.', use: 'hold', tool: 'bow', tier: 1, one: true },
  arrow: { name: 'Arrow', lb: 0.1, does: 'For the bow.' },
  rifle: { name: 'Rifle', lb: 9, does: 'Shoots cartridges, a long way.', use: 'hold', tool: 'rifle', tier: 1, one: true },
  round: { name: 'Cartridge', lb: 0.1, does: 'For the rifle.' },
  dart: { name: 'Sleeping dart', lb: 0.1, does: 'Makes a hunter sleep. Bow or rifle.' },          // (his: "the ammo would just be different for Tranquilizer", the same bow or rifle. How many one needs: labs/dino/darts.js)
  saddle: { name: 'Saddle', lb: 8, does: 'For riding an animal that trusts you.' },
  bigsaddle: { name: 'Long-neck saddle', lb: 16, does: 'For riding a long-neck. It has a roof.' },
  circsaw: { name: 'Circular saw', lb: 8, does: 'Cuts logs for what you build. Runs on a battery.', one: true },
  fig: { name: 'Fig', lb: 0.2, does: 'Food for you, and for plant eaters.', use: 'food', gives: 10, word: 'Eat' },
  meat: { name: 'Meat', lb: 2, does: 'Food. It fills you more than berries do.', use: 'food', gives: 25, word: 'Eat' },          // (a small animal brought down: hunted.js)
  // (thrown over a small animal that runs from you: net.js. STAND-IN: 4 lb, the weight of its ropes)
  net: { name: 'Throwing net', lb: 4, does: 'Holds a small animal still for a while. It hurts nobody.', use: 'hold', tool: 'net', tier: 1, one: true },
  // (held in the LEFT hand, beside whatever is in the right one: torch.js. Two of them, and your partner takes one)
  torch: { name: 'Torch', lb: 1, does: 'Light in your left hand. Hunters keep off it a little.', use: 'hold', tool: 'torch', tier: 1, left: true },
  fish: { name: 'Fish', lb: 2.5, does: 'Food. It fills you more than berries do.', use: 'food', gives: 25, word: 'Eat' },          // (out of the river, the lakes and the sea's shallows, with a spear: fish.js. 2½ lb and 25: ten for each pound, as its question says. STAND-IN)
  // (off the drying rack: rack.js. STAND-IN: 15 a strip, three strips out of a piece: 45, where it feeds you 25 raw, and a third of the weight gone with the water)
  dried: { name: 'Dried meat', lb: 0.5, does: 'Light to carry. Dried meat feeds you more than raw.', use: 'food', gives: 15, word: 'Eat' },
  driedfish: { name: 'Dried fish', lb: 0.5, does: 'Light to carry. Dried fish feeds you more than raw.', use: 'food', gives: 15, word: 'Eat' },
  // (THE DINOSAUR ARMOUR: worn, not held: armour.js. What a piece is good for is rules_armour.js: its line on the card goes by how scary the game is)
  bone: { name: 'Old bone', lb: 2, does: 'Armor is made of these.' },
  bonehelmet: { name: 'Bone helmet', lb: 5, does: 'To wear.', use: 'wear', word: 'Wear', one: true },
  bonechest: { name: 'Chest plate', lb: 12, does: 'To wear.', use: 'wear', word: 'Wear', one: true },
  bonebracers: { name: 'Bone bracers', lb: 4, does: 'To wear.', use: 'wear', word: 'Wear', one: true },
  bonekilt: { name: 'Bone kilt', lb: 8, does: 'To wear.', use: 'wear', word: 'Wear', one: true },
  gauss: { name: 'Gauss gun', lb: 12, does: 'Runs on the base\'s power.', use: 'hold', tool: 'gauss', tier: 1, one: true },
};
export const WORTH = { rock: { stone: 3 } };
export const FROM = {
  wood: { of: 'tree', tool: 'axe' }, stone: { of: 'ground' }, stick: { of: 'ground' }, vine: { of: 'ground' }, berries: { of: 'bush' }, fig: { of: 'fruit tree' }, meat: { of: 'hunt', tool: 'spear' }, fish: { of: 'water', tool: 'spear' },
  circsaw: { of: 'lab' }, bone: { of: 'old skeleton' }, rock: { of: 'boulder', tool: 'pick' }, ore: { of: 'site', tool: 'pick' }, copperore: { of: 'site', tool: 'pick' }, sulfur: { of: 'site', tool: 'pick' },
};
export const RECIPES = [
  // (the first axe is the Hologram UI Lab's set C, recipes.js; it is here so that the tree is whole, and a test holds the two together)
  { id: 'axe', at: 'hand', of: { stone: 1, stick: 1, vine: 2 }, gives: 1 },
  { id: 'pick', at: 'hand', of: { stone: 2, stick: 1, vine: 2 }, gives: 1 },
  { id: 'spear', at: 'hand', of: { stone: 1, stick: 2, vine: 3 }, gives: 1 },
  { id: 'rope', at: 'hand', of: { vine: 4 }, gives: 1 },
  { id: 'net', at: 'hand', of: { rope: 4 }, gives: 1 },
  // (STAND-IN: one stick, its end wound with two vines)
  { id: 'torch', at: 'hand', of: { stick: 1, vine: 2 }, gives: 1 },
  { id: 'board', at: 'bench', of: { wood: 1 }, gives: 4 },          // (the game's maker's number: "A log can be split into 4 boards. The crate takes 12 boards")
  { id: 'board', at: 'sawmill', of: { wood: 1 }, gives: 5 },
  { id: 'bow', at: 'bench', of: { stick: 2, rope: 1 }, gives: 1 },
  { id: 'arrow', at: 'bench', of: { stick: 1, stone: 1 }, gives: 4 },
  // (STAND-IN: the berries are boiled down to what makes one sleepy: a berry and a half in each)
  { id: 'dart', at: 'bench', of: { stick: 1, stone: 1, berries: 6 }, gives: 4 },
  { id: 'saddle', at: 'bench', of: { board: 4, rope: 3 }, gives: 1 },
  { id: 'bigsaddle', at: 'bench', of: { board: 8, rope: 6 }, gives: 1 },
  { id: 'ironaxe', at: 'bench', of: { iron: 2, stick: 1, rope: 1 }, gives: 1 },
  { id: 'machete', at: 'bench', of: { iron: 1, stick: 1, rope: 1 }, gives: 1 },
  { id: 'ironpick', at: 'bench', of: { iron: 3, stick: 1, rope: 1 }, gives: 1 },
  { id: 'bonehelmet', at: 'bench', of: { bone: 4, rope: 1 }, gives: 1 },
  { id: 'bonechest', at: 'bench', of: { bone: 8, rope: 2 }, gives: 1 },
  { id: 'bonebracers', at: 'bench', of: { bone: 4, rope: 1 }, gives: 1 },
  { id: 'bonekilt', at: 'bench', of: { bone: 6, rope: 2 }, gives: 1 },
  { id: 'iron', at: 'smelter', of: { ore: 2 }, gives: 1, burns: ['wood', 4] },
  { id: 'copper', at: 'smelter', of: { copperore: 2 }, gives: 1, burns: ['wood', 4] },
  // (hung up on the drying rack, a piece cut into three strips: rack.js)
  { id: 'dried', at: 'rack', of: { meat: 1 }, gives: 3 },
  { id: 'driedfish', at: 'rack', of: { fish: 1 }, gives: 3 },
  { id: 'round', at: 'fabricator', of: { copper: 1, sulfur: 1 }, gives: 10 },
  { id: 'rifle', at: 'fabricator', of: { iron: 4, copper: 1, board: 2 }, gives: 1 },
  { id: 'gauss', at: 'fabricator', of: { iron: 6, copper: 8 }, gives: 1 },
];
export const BUILDINGS = {
  crate: { name: 'Crate', foot: [1, 0.8], of: { board: 12, rope: 1 }, after: 'bench', holds: 200, does: 'Holds 200 pounds. What is made at the base is made from every crate in it.' },
  bench: { name: 'Workbench', foot: [2, 1], of: { wood: 6, stone: 4, rope: 2 }, does: 'Boards, saddles, iron tools.' },
  smelter: { name: 'Smelter', foot: [2, 2], of: { rock: 8, wood: 2 }, does: 'Melts ore into bars. Burns wood.' },
  still: { name: 'Still', foot: [1.5, 1.5], of: { stone: 6, wood: 2, vine: 4 }, does: 'Clean water at the base.' },
  trough: { name: 'Trough', saw: true, foot: [2, 1], of: { wood: 3 }, does: 'Food for the animals you tame.' },
  // (DEFENCE: a fire before there is any power, and a high place to look out from; both by hand)
  fire: { name: 'Campfire', foot: [1.4, 1.4], of: { stone: 4, wood: 2 }, does: 'Light and food by night. Hunters keep out of its light.' },
  // (DECIDED 2026-12-28, "a meat drying rack, but it might attract predators": rack.js. STAND-IN, what it takes: the poles it stands on and hangs by)
  rack: { name: 'Drying rack', foot: [2, 1], of: { stick: 8, rope: 2 }, does: 'Dried meat and fish feed you more. Hunters smell it from far off.' },
  lookout: { name: 'Lookout', saw: true, foot: [2.6, 2.2], of: { wood: 14, rope: 4 }, after: 'bench', does: 'Higher than the wall: you see all round, and over it.' },
  bush: { name: 'Berry bush', foot: [1.5, 1.5], of: { berries: 10 }, does: 'Berries by the lab, once it has grown.' },
  sapling: { name: 'Fruit tree', foot: [2, 2], of: { berries: 10, stick: 1 }, does: 'Grows slowly. Fruit for you and for plant eaters.' },
  // (2026-12-27, out of the plan's own words, "Power, from small to big: a hand crank, a water wheel, solar panels": boards and rope, so that it is the first light, before the wheel. It took iron and copper bars, and came after it)
  crank: { name: 'Hand crank', foot: [1, 1], of: { board: 4, rope: 1 }, after: 'bench', makes: 1, by: 'hand', does: 'Wind it up and it makes 1 power for a while.' },
  // (2 ropes since 2026-12-27, 4 before: about 80 vines lie within 60 m of a landing place, four go into a rope, and five such wheels want forty)
  wheel: { name: 'Water wheel', foot: [3, 2], of: { wood: 10, rope: 2 }, after: 'bench', makes: 4, by: 'river', goes: 'in the river', does: 'Makes 4 power, day and night. Needs a copper cable to the lab.' },
  // (2026-12-27, STAND-IN: hollowed out of logs as the game's maker's own canoe is; for the water, once there is a workbench)
  canoe: { name: 'Canoe', saw: true, foot: [1, 5], of: { wood: 10, rope: 2 }, after: 'bench', goes: 'by the water', does: 'Takes two of you over deep water.' },
  sawmill: { name: 'Sawmill', saw: true, foot: [3, 1.5], of: { wood: 8, iron: 4, rope: 2 }, after: 'bench', uses: 2, does: 'Saws logs by itself: 5 boards from each.' },
  goodwheel: { name: 'Sawn water wheel', short: 'Sawn wheel', foot: [3, 2], of: { board: 40, iron: 6 }, after: 'bench', makes: 10, by: 'river', goes: 'in the river', does: 'Makes 10 power, day and night. Needs a copper cable to the lab.' },
  solar: { name: 'Solar panel', foot: [2, 1.5], of: { iron: 2, copper: 3 }, after: 'fabricator', makes: 2, by: 'day', does: 'Makes 2 power while the sun is up.' },
  floodlight: { name: 'Floodlight', foot: [1, 1], of: { iron: 1, copper: 2 }, after: 'fabricator', uses: 1, does: 'Hunters do not like the light.' },
  // (2027-01-01, the game's maker: "instead of crafting the saw, it should be able to craft a battery charger for when it runs low on power": saw.js)
  charger: { name: 'Charger', foot: [1, 1], of: { iron: 1, copper: 2 }, after: 'fabricator', uses: 1, does: 'Fills the battery of the saw.' },
  alarm: { name: 'Sensor tower', foot: [1.6, 1.6], of: { iron: 2, copper: 2 }, after: 'fabricator', uses: 1, does: 'Sounds an alarm when a hunter comes near.' },
  ballista: { name: 'Ballista', foot: [2, 2], of: { board: 8, rope: 4, iron: 2 }, after: 'bench', does: 'A bow as big as a cart. For the biggest hunters.' },
  turret: { name: 'Sonic turret', foot: [2, 2], of: { iron: 6, copper: 8 }, after: 'fabricator', uses: 3, does: 'A loud push of sound sends hunters away.' },
  incubator: { name: 'Incubator', foot: [1, 1], of: { iron: 4, copper: 4, board: 2 }, after: 'fabricator', uses: 1, does: 'Keeps an egg warm until it hatches.' },
  miner: { name: 'Robot miner', foot: [2, 2], of: { iron: 8, copper: 6 }, after: 'fabricator', uses: 2, does: 'Digs at an ore site by itself, for days.' },
};
// MADE AT THE FABRICATOR, PLACED FROM ABOVE (2027-01-01, the game's maker: "don't show solar panel there unless you have built one with the fabricator"): what these take is paid at the machine, out comes the
// thing itself, half the weight of its parts, in your pack or a crate like any other; that is all its building takes then, with no question a second time, and what comes back when it is taken away
export const MADE = ['solar', 'charger', 'floodlight', 'alarm', 'incubator', 'turret', 'miner'];
for (const id of MADE) { const B = BUILDINGS[id], lb = (k) => GOODS[k].lb; RECIPES.push({ id, at: 'fabricator', of: B.of, gives: 1 }); GOODS[id] = { name: B.name, lb: Math.round(Object.entries(B.of).reduce((t, [k, n]) => t + lb(k) * n, 0) / 2), does: B.does, builds: true }; B.of = { [id]: 1 }; B.made = true; }
// (weighed on 2026-12-27 against all the rest: a ring of 40 pieces of pointed logs is 120 logs, some 28 thin trees; at 4 a piece it was 60 trees, four times the work of the message home. Nine pointed logs stand in
// a piece: each log you bring is cut in three)
export const FENCES = { wood: { wood: 3 }, stone: { rock: 3 }, metal: { iron: 2 }, electric: { copper: 1 } };          // (electric: wire on a piece that stands; ELECTRIC pieces use one power)
export const ELECTRIC = 10;
// (what the ball left standing: dark until there is power for it. message, home: the wormhole's own two)
export const LAB = { lamps: { name: 'Lab lights', uses: 1 }, fabricator: { name: 'Fabricator', uses: 3 }, radio: { name: 'Radio desk', uses: 1 }, message: { name: 'Wormhole: a message', uses: 20 }, home: { name: 'Wormhole: the way home', uses: 50 } };
