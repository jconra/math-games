// WHAT IS HEARD, but for the animals (their calls come with the island: labs/dino/sound.js). Every sound is a Sound Lab patch played by the
// dinosaur project's one copy of the engine (labs/dino/audio/patch.js, asked for with the very number labs/dino/sound.js asks with, or
// the page would hold two engines); nothing is wired here. The levels and distances are the Sound Lab's own table for the game.
//   const S = makeSounds({ you: 'man' })      wakes at the first touch or key (a browser plays nothing before one)
//   S.play(name, { at, ... })                 a patch by its short name (SOUNDS), from a place in the world, or all round (no `at`)
//   S.keep(id, name, { at, k, values })       a sound that goes on (rain, a fire, a wheel turning): asked for EVERY FRAME while it does, by an id of its own; not asked for any more, it fades away. Its knobs turn while it plays (values: { speed })
//   S.say(name, { at })                       your partner says a line of LINES, in his or her own voice, from `at` (a Vector3 that moves, or a function giving one): { name, secs }, or null: another line is
//                                             (now: true: its recording is fetched at once even while you are inside; else none is before you are out)
//                                             being said, or its recording is not in yet (it is fetched next). S.saying: the name of the line being said, or null
//   S.stop(voice)                             what play() gave back, cut short (a gate turned round in the middle of its swing)
//   S.charge(on)                              the machine charging: started, or cut off
//   S.air(open, elevation)                    the island's own air: how much of it comes in (0 to 1), and how high the sun is (degrees)
//   S.update(camera)                          each frame: the ears
//   S.step(surface, { at, k, values })        one foot landing (feet.js)
//   S.heard                                   can anything be heard yet;  S.state() for the rigs: what was played, when
export const PATCH_FILE = '../../labs/dino/audio/patch.js?v=16';
// near: heard whole within so many metres, then softer as near / distance to the power `off`; far: nothing past it; g: how loud (an animal's
// call beside you is 1); echo: how much of the room's or the open air's echo it keeps
const spoken = { g: 1, near: 4, far: 40, off: 1, echo: 0.35, later: true, voice: true }; const FOOT = { g: 0.56, near: 3, far: 14, off: 1, echo: 0.25 }, pushed = { g: 1, near: 2, far: 25, off: 1.3, echo: 0.35 };
// what is done by hand (heard where it is done, with a step's own echo) and what is thrown in light (all round, no echo): the levels are in the patches, so g is 1.
// tone: a knob turned afresh every play, or two swings in twelve are the same sound; size: handed by who plays it (heardTree, heardStone)
const hand = (near, far) => ({ g: 1, near, far, off: 1, echo: FOOT.echo, tone: true, later: true }), wild = (near, far) => ({ ...hand(near, far), wild: true }), light = { g: 1, echo: 0, later: true };
// wild: what is only heard once you are out on the island (made ready then); going: what goes on where it stands, all: what is all round (weather)
const going = (near, far) => ({ g: 1, near, far, off: 1.2, echo: 0.2, later: true, goes: true, wild: true }), all = { g: 1, echo: 0, later: true, wild: true };
export const SOUNDS = {
  // what is said in the opening (meeting.js, opening.js): the head researcher and the scientist at the table, the head researcher over the control room's speaker, and your partner
  'everyone ready': { patch: 'DINO — LEAD IS EVERYONE READY', ...spoken }, capacitors: { patch: 'DINO — SCIENTIST CAPACITORS', ...spoken }, cooling: { patch: 'DINO — SCIENTIST COOLING', ...spoken }, 'were ready': { patch: (w) => `DINO — ${w} WERE READY`, ...spoken },
  'opening in': { patch: 'DINO — LEAD OPENING IN', ...spoken }, 'power is out': { patch: (w) => `DINO — ${w} POWER IS OUT`, ...spoken }, 'where are we': { patch: (w) => `DINO — ${w} WHERE ARE WE`, ...spoken },
  slides: { patch: 'DINO — DOOR SLIDES', g: 0.7, near: 2, far: 20, off: 1.3, echo: 0.3 },
  pushed: { patch: 'DINO — DOOR PUSHED OPEN', ...pushed }, pulled: { patch: 'DINO — DOOR PULLED SHUT', ...pushed },
  charge: { patch: 'DINO — EXPERIMENT CHARGE', g: 1, echo: 0.3 }, flash: { patch: 'DINO — EXPERIMENT FLASH', g: 1, echo: 0 }, fails: { patch: 'DINO — EXPERIMENT POWER FAILS', g: 1, echo: 0.3 },
  // gathering (gather.js), what is thrown in light, and the pack (carry.js): the Sound Lab's own table for the game. A name it has not got is passed over (`later`)
  chop: { patch: 'DINO — CHOP WOOD', ...hand(5, 120) }, cracks: { patch: 'DINO — TREE CRACKS', ...hand(6, 180) }, lands: { patch: 'DINO — TREE LANDS', ...hand(8, 250) }, strike: { patch: 'DINO — STRIKE STONE', ...hand(5, 120) }, splits: { patch: 'DINO — STONE SPLITS', ...hand(6, 150) },
  picked: { patch: 'DINO — BERRIES PICKED', ...hand(2, 15) }, drink: { patch: 'DINO — DRINK', ...hand(2, 12) }, eat: { patch: 'DINO — EAT', ...hand(2, 10) }, 'to hand': { patch: 'DINO — TOOL TO HAND', ...hand(2, 12) },
  'card opens': { patch: 'DINO — CARD OPENS', ...light }, 'card shuts': { patch: 'DINO — CARD SHUTS', ...light }, right: { patch: 'DINO — ANSWER RIGHT', ...light }, wrong: { patch: 'DINO — ANSWER WRONG', ...light }, 'help opens': { patch: 'DINO — HELP OPENS', ...light },
  'ring fills': { patch: 'DINO — RING FILLS', ...light }, 'ring full': { patch: 'DINO — RING FULL', ...light }, lifts: { patch: 'DINO — BEAM LIFTS', ...light, tone: true }, 'beam lands': { patch: 'DINO — BEAM LANDS', ...light }, full: { patch: 'DINO — PACK FULL', ...light },
  'inventory opens': { patch: 'DINO — INVENTORY OPENS', ...light }, 'inventory shuts': { patch: 'DINO — INVENTORY SHUTS', ...light },
  // the slides (start.js, picking.js): the view goes over to somebody at the table, something small of theirs is changed, how risky it is to be (the third is the weather's far thunder), and the white of the way back into a saved game
  'looks over': { patch: 'DINO — VIEW GOES OVER', ...light, tone: true }, tick: { patch: 'DINO — CHOICE TICKS', ...light, tone: true }, 'risk friendly': { patch: 'DINO — RISK FRIENDLY', ...light }, 'risk adventure': { patch: 'DINO — RISK ADVENTURE', ...light, tone: true }, 'risk scary': { patch: 'DINO — THUNDER FAR', ...light, tone: true }, 'white rises': { patch: 'DINO — WHITE RISES', ...light },
  // planning and building a fence (base.js, build.js, through.js). A piece is taken down from the plan's view, some 40 m up, so it carries further than what is done by hand
  'plan opens': { patch: 'DINO — PLAN OPENS', ...light }, 'plan shuts': { patch: 'DINO — PLAN SHUTS', ...light }, 'post marked': { patch: 'DINO — POST MARKED', ...light, tone: true }, 'ring closes': { patch: 'DINO — RING CLOSES', ...light },
  'post set': { patch: 'DINO — POST SET', ...hand(4, 90) }, 'rail laid': { patch: 'DINO — RAIL LAID', ...hand(4, 70) }, 'piece down': { patch: 'DINO — PIECE DOWN', ...hand(20, 160) }, 'gate opens': { patch: 'DINO — GATE OPENS', ...hand(4, 60) }, 'gate shuts': { patch: 'DINO — GATE SHUTS', ...hand(4, 60) },
  // picking up and making (loose.js, craft.js): what is done down on the ground is heard close by only
  taken: { patch: 'DINO — PICKED UP', ...hand(2, 15) }, 'part laid': { patch: 'DINO — PART LAID DOWN', ...hand(2, 15) }, 'stone set': { patch: 'DINO — STONE SET', ...hand(3, 40) }, 'vine wound': { patch: 'DINO — VINE WOUND', ...hand(2, 15) }, made: { patch: 'DINO — THING MADE', ...light },
  // digging, and what is made and built (ore.js, stations.js): blows and knocks where they fall; what goes on (`keep`) is a fire, a machine
  dig: { patch: 'DINO — PICK IN ROCK', ...wild(5, 120) }, 'ore loose': { patch: 'DINO — ORE COMES LOOSE', ...wild(4, 60) }, 'stone laid': { patch: 'DINO — STONE LAID', ...wild(4, 70) }, 'log set': { patch: 'DINO — LOG SET', ...wild(4, 90) }, 'thing rises': { patch: 'DINO — BUILDING RISES', ...wild(5, 60) },
  'bench knock': { patch: 'DINO — BENCH KNOCK', ...wild(4, 60) }, saw: { patch: 'DINO — SAW STROKE', ...wild(4, 60) }, 'crate opens': { patch: 'DINO — CRATE OPENS', ...wild(2, 20) }, 'crate shuts': { patch: 'DINO — CRATE SHUTS', ...wild(2, 20) },
  'smelter burns': { patch: 'DINO — SMELTER BURNS', ...going(3, 45) }, 'bar done': { patch: 'DINO — BAR DONE', ...wild(3, 40) }, prints: { patch: 'DINO — FABRICATOR PRINTS', ...going(2, 25) }, printed: { patch: 'DINO — THING PRINTED', ...wild(2, 25) },
  'light set': { patch: 'DINO — LIGHT SET', ...light, tone: true, wild: true }, 'still drips': { patch: 'DINO — STILL DRIPS', ...going(4, 18) }, 'incubator hums': { patch: 'DINO — INCUBATOR HUMS', ...going(1.5, 9) },
  // (sawn: the mill's blade at each stroke down, half a turn of its wheel long; a board onto its stack; the lab's saw, one whole cut of rules_stations.js bench.cord)
  'sawmill stroke': { patch: 'DINO — SAWMILL STROKE', ...wild(6, 80) }, 'board falls': { patch: 'DINO — BOARD FALLS', ...wild(5, 60) }, 'circular saw': { patch: 'DINO — CIRCULAR SAW', ...wild(4, 80) },
  // the robot at the ore
  'drill grinds': { patch: 'DINO — DRILL GRINDS', ...going(3, 60) }, 'robot steps': { patch: 'DINO — ROBOT STEPS', ...wild(3, 25) }, 'ore in box': { patch: 'DINO — ORE IN BOX', ...wild(3, 30) },
  // power (power.js): the crank and the wheel where they turn, the lab coming back
  crank: { patch: 'DINO — CRANK TURNS', ...going(2, 30) }, 'wheel turns': { patch: 'DINO — WATER WHEEL', ...going(5, 80) }, 'power on': { patch: 'DINO — POWER COMES ON', g: 1, echo: 0.3, later: true, wild: true }, 'power off': { patch: 'DINO — POWER GOES OFF', g: 1, echo: 0.3, later: true, wild: true }, switch: { patch: 'DINO — SWITCH', ...wild(2, 15) }, 'lab hums': { patch: 'DINO — LAB HUMS', ...going(3, 18) },
  // the weather (weather.js): all round; the rain on the roof is what is heard of it inside
  rain: { patch: 'DINO — RAIN', ...all, goes: true }, 'rain on roof': { patch: 'DINO — RAIN ON THE ROOF', ...all, goes: true }, 'storm wind': { patch: 'DINO — STORM WIND', ...all, goes: true }, 'thunder near': { patch: 'DINO — THUNDER NEAR', ...all, tone: true }, 'thunder far': { patch: 'DINO — THUNDER FAR', ...all, tone: true },
  // the nights and what keeps them off (danger.js, defences.js)
  alarm: { patch: 'DINO — ALARM', ...wild(12, 260), tone: false }, floodlight: { patch: 'DINO — FLOODLIGHT ON', ...wild(4, 60) }, 'fence hums': { patch: 'DINO — FENCE HUMS', ...going(1.5, 12) }, 'fence sparks': { patch: 'DINO — FENCE SPARKS', ...wild(6, 140) }, 'big step': { patch: 'DINO — BIG STEP', ...wild(12, 220) }, 'heavy step': { patch: 'DINO — HEAVY STEP', ...wild(5, 70) }, 'big hunter rumbles': { patch: 'DINO — BIG HUNTER CALL', ...wild(12, 240), tone: false },
  'fence pushed': { patch: 'DINO — FENCE PUSHED', ...wild(6, 90) }, 'raptor found it': { patch: 'DINO — RAPTOR FOUND IT', ...wild(14, 260), tone: false }, 'frog low': { patch: 'DINO — FROG LOW', ...wild(5, 75) }, 'frog high': { patch: 'DINO — FROG HIGH', ...wild(5, 75) }, 'frog rattle': { patch: 'DINO — FROG RATTLE', ...wild(5, 75) },
  'claws on wood': { patch: 'DINO — CLAWS ON WOOD', ...wild(5, 110) }, 'wood gives': { patch: 'DINO — WOOD GIVES', ...wild(6, 160) }, 'knocked down': { patch: 'DINO — KNOCKED DOWN', ...wild(3, 30) }, waking: { patch: 'DINO — WAKING', g: 1, echo: 0, later: true, wild: true },
  spear: { patch: 'DINO — SPEAR THRUST', ...wild(3, 40) }, bow: { patch: 'DINO — BOW SHOT', ...wild(3, 50) }, 'arrow lands': { patch: 'DINO — ARROW LANDS', ...wild(4, 60) }, rifle: { patch: 'DINO — RIFLE SHOT', ...wild(14, 500) }, gauss: { patch: 'DINO — GAUSS SHOT', ...wild(12, 400) }, ballista: { patch: 'DINO — BALLISTA SHOT', ...wild(8, 220) }, 'ballista wound': { patch: 'DINO — BALLISTA WOUND', ...wild(3, 40) }, 'bolt laid': { patch: 'DINO — BOLT LAID ON', ...wild(3, 30) }, 'rifle bolt': { patch: 'DINO — RIFLE BOLT', ...wild(2, 25) }, sonic: { patch: 'DINO — SONIC PUSH', ...wild(12, 260) },
  // your animals, the nests, the message home
  'saddle on': { patch: 'DINO — SADDLE ON', ...wild(2, 20) }, chews: { patch: 'DINO — BIG CHEW', ...wild(3, 30) }, 'egg taken': { patch: 'DINO — EGG TAKEN', ...wild(2, 15) }, 'egg cracks': { patch: 'DINO — EGG CRACKS', ...wild(2, 20) }, baby: { patch: 'DINO — BABY PEEPS', ...wild(3, 40) },
  'berries taken': { patch: 'DINO — BERRIES FROM THE HAND', ...wild(3, 20) }, 'nose stroked': { patch: 'DINO — NOSE STROKED', ...wild(3, 20) }, mounts: { patch: 'DINO — INTO THE SADDLE', ...wild(4, 30) }, rung: { patch: 'DINO — FOOT ON RUNG', ...wild(4, 25) }, 'rope rung': { patch: 'DINO — FOOT ON ROPE LADDER', ...wild(5, 25) }, riding: { patch: 'DINO — RIDING STEP', ...wild(6, 25) }, 'fish speared': { patch: 'DINO — SPEAR IN WATER', ...wild(4, 30) }, 'fish dart off': { patch: 'DINO — FISH DART OFF', ...wild(3, 12) }, 'little feet': { patch: 'DINO — LITTLE FEET', ...wild(2, 10) }, /* (the one that goes along with you outside the fence: a step like your own) */ 'raptor step': { patch: 'DINO — STEP GRASS', ...wild(4, 22) }, 'shakes itself': { patch: 'DINO — SHAKES AND SNEEZES', ...wild(3, 25) },
  'tear hums': { patch: 'DINO — TEAR HUMS', ...going(8, 40) }, 'tear shuts': { patch: 'DINO — TEAR SHUTS', ...wild(8, 60) }, bell: { patch: 'DINO — BELL', ...wild(8, 260) }, ball: { patch: 'DINO — BALL KICKED', ...wild(4, 50) }, chair: { patch: 'DINO — CHAIR PUSHED BACK', ...wild(6, 30) }, claps: { patch: 'DINO — HANDS CLAP', ...wild(6, 40) },
  radio: { patch: 'DINO — RADIO STATIC', ...going(2, 14) }, 'message sent': { patch: 'DINO — MESSAGE SENT', ...wild(3, 25) }, 'place found': { patch: 'DINO — PLACE FOUND', ...light, wild: true },
  // the canoe (canoe.js; a stroke is two sounds, so each is on its frame however fast you paddle. The two that go on: values: { speed })
  'paddle dips': { patch: 'DINO — PADDLE DIPS', ...wild(4, 45) }, 'paddle lifts': { patch: 'DINO — PADDLE LIFTS', ...wild(3, 30) }, 'paddle knocks': { patch: 'DINO — PADDLE KNOCKS', ...wild(4, 45) }, 'into canoe': { patch: 'DINO — FOOT IN CANOE', ...wild(4, 40) }, 'canoe scrapes': { patch: 'DINO — CANOE SCRAPES', ...going(4, 45) }, 'canoe runs': { patch: 'DINO — CANOE RUNS', ...going(3, 25) }, 'canoe lands': { patch: 'DINO — NOSE ON SAND', ...wild(4, 45) },
  // the torch (torch.js; 'torch burns': values: { speed }, 0 standing to 1 running), a drop of rain in any open flame, and the campfire's own burning (campfire.js)
  'torch lit': { patch: 'DINO — TORCH LIT', ...wild(3, 30) }, 'torch out': { patch: 'DINO — TORCH OUT', ...wild(3, 25) }, 'drop in fire': { patch: 'DINO — DROP IN FIRE', ...wild(2, 16) }, 'torch burns': { patch: 'DINO — TORCH BURNS', ...going(2, 18) }, 'campfire burns': { patch: 'DINO — CAMPFIRE BURNS', loop: 0.7, ...going(3, 45) },          // (loop: Mathwood's crackle, fireloop.js, and how loud; its patch only till that is made)
  // the dinosaur armour (armour.js): put on, taken off, its clatter on a running step, a blow that lands on it (danger.js)
  'armour on': { patch: 'DINO — ARMOUR ON', ...wild(3, 20) }, 'armour off': { patch: 'DINO — ARMOUR OFF', ...wild(3, 20) }, 'armour steps': { patch: 'DINO — ARMOUR STEPS', ...wild(3, 18) }, 'blow on bone': { patch: 'DINO — BLOW ON BONE', ...wild(5, 50) },
  // sleeping darts (weapons.js), and the hunter they put to sleep: it lies down (its weight at 0.32 s), and one breath of its sleep (2 s: asked for each time its head begins to rise)
  'bow dart': { patch: 'DINO — DART FROM BOW', ...wild(4, 50) }, 'rifle dart': { patch: 'DINO — DART FROM RIFLE', ...wild(5, 80) }, 'dart lands': { patch: 'DINO — DART GOES IN', ...wild(5, 60) }, 'big one lies down': { patch: 'DINO — BIG BODY DOWN', ...wild(9, 90) }, 'breath asleep': { patch: 'DINO — BREATH ASLEEP', ...wild(4, 32) },
  // the sonic turret's head going round (turret.js; values: { speed }), standing still to aim; and the rope ladder at a tall animal's side (mount.js: down in 0.35 s, up in 0.5)
  'turret turns': { patch: 'DINO — TURRET TURNS', ...going(4, 45) }, 'turret aims': { patch: 'DINO — TURRET AIMS', ...wild(5, 60) }, 'ladder down': { patch: 'DINO — ROPE LADDER DOWN', ...wild(4, 30) }, 'ladder up': { patch: 'DINO — ROPE LADDER UP', ...wild(4, 30) },
  // ropes (ropes.js): one comes straight; a knot tied (0.9 s, drawn tight at 0.72), and loosed (0.7 s); a hanging bridge as it swings (values: { speed }, 0 still to 1). A foot on its boards: UNDERFOOT.planks
  'rope tight': { patch: 'DINO — ROPE TIGHT', ...wild(3, 30) }, 'knot tied': { patch: 'DINO — KNOT TIED', ...wild(3, 22) }, 'knot loosed': { patch: 'DINO — KNOT LOOSED', ...wild(3, 22) }, 'bridge creaks': { patch: 'DINO — BRIDGE CREAKS', ...going(4, 40) },
  // the throwing net (net.js): it opens in the air as it leaves the hand (0.55 s); it comes down, its strands on the back at once, its rim on the grass at 0.5 s; something pulls at it (0.3 s, played with 'rope tight')
  'net opens': { patch: 'DINO — NET OPENS', ...wild(4, 40) }, 'net lands': { patch: 'DINO — NET LANDS', ...wild(4, 40) }, 'net tugs': { patch: 'DINO — NET TUGS', ...wild(3, 30) },
  day: { patch: 'DINO — AIR DAY', g: 1, echo: 0 }, night: { patch: 'DINO — AIR NIGHT', g: 1, echo: 0 },
};
// WHAT YOUR PARTNER CAN SAY (S.say): the line bank the game's maker approved and the thirty after it, recorded in both voices, by what they are for (a name's own words, and when it was meant; empty: the words
// say it). Danger's are fetched first, and none before you are out on the island. Nothing here decides when anything is said: that is for who asks.
export const LINES = {
  danger: { 'look out': 'a hunter close by', 'help me': 'an animal is on your partner', 'run': '', 'get inside': 'a hunter at the base', 'behind you': '', 'stay quiet': 'a hunter far off, not looking', 'its coming back': '', 'its gone': 'the hunter has left', 'that was close': 'after it' },
  start: { 'we need tools': 'out of the door with empty hands', 'look for stones': 'there is no stone yet for an axe', 'lets make an axe': 'the pack holds all an axe takes', 'that tree is too thick': 'the axe in hand will not fell it', 'we need a better axe': 'after that: what to do about it' },
  food: { 'we should find water': 'the water runs low', 'we should find food': 'food runs low', 'lets eat': 'at food, both hungry' },
  base: { 'lets build a fence': 'enough wood, no fence yet', 'the fence is done': 'the ring closes', 'lets make it': 'at a bench or kneeling, all of it there', 'we have what we need': 'the crates hold it all', 'we dont have enough': 'something is short', 'ill put it away': 'carrying to the crate' },
  dinosaurs: { 'easy now': 'to an animal being tamed', 'its watching us': 'an animal has seen you', 'it trusts us': 'an animal is tame', 'its hatching': 'an egg cracks', 'its hungry': 'a tame one wants feeding' },
  night: { 'lets light a fire': 'dusk, wood in the pack', 'stay close': 'dark, away from the base', 'its morning': 'the sun is up', 'the power is back': 'the lab wakes', 'we need more power': 'something will not start' },
  leads: { 'what should we do': 'nothing under way', 'follow me': 'he or she goes first', 'you lead': 'you go first', 'check the map': 'a mark is on the map' },
  story: { 'the rest of the lab is gone': 'seeing the cut wall for the first time', 'were on our own': 'after that' },
  notice: { 'look at that': 'a first sight (also in the opening)', 'did you hear that': 'a call in the dark', 'what was that': '', 'its getting dark': 'dusk', 'a storm is coming': 'the sky closes', 'i think its friendly': '', 'thats a big one': '' },
  answers: { 'okay': 'an order taken', 'yes': 'yes', 'no': 'no', 'not now': 'busy, or in danger', 'on my way': 'called from afar', 'done': 'a job is finished', 'thanks': 'given something', 'sorry': 'in your way, or got it wrong', 'good idea': 'you planned something' },
  asking: { 'what are you doing': '', 'lets go back': 'far out, late', 'can you help me': '', 'need a hand': 'you work at something big', 'come with me': '', 'wait here': '', 'over here': 'found something', 'where are you': 'lost sight of you', 'lets go': 'setting out (also in the opening)' },
  jobs: { 'lets gather wood': 'a job', 'lets gather ore': 'a job', 'lets gather stone': 'a job', 'lets pick berries': 'a job', 'lets get water': 'a job', 'lets go fishing': 'a job', 'lets build': 'a job', 'lets feed the dinosaurs': 'a job', 'ill keep watch': 'a job, at night', 'my pack is full': '', 'we need more wood': '', 'we need more stone': '', 'we need more ore': '' },
  feeling: { 'im hurt': '', 'im hungry': '', 'im thirsty': '', 'im tired': '', 'im okay': 'after a knock', 'thats better': 'after food, water, rest' },
  math: { 'thats it': 'a right answer', 'nice work': '', 'not quite try again': 'a wrong answer (seldom)', 'lets work it out': 'Help is opened' },
  'no words': { 'grunt': 'lifting', 'ow': 'hurt', 'gasp': 'startled', 'laugh': '', 'sigh': 'sitting down, tired' },
};
export const LINE_NAMES = Object.values(LINES).flatMap((g) => Object.keys(g)), linePatch = (name, who) => `DINO — ${who} ${name.toUpperCase()}`;
// how big a thing sounds, 0 to 1: a tree by its height (a thin palm 0, 16 m a half, 30 m and over 1), a boulder by its width (a metre 0.1, five 0.6)
export const heardTree = (h) => (h < 16 ? Math.max(0, (h - 6) / 20) : Math.min(1, 0.5 + (h - 16) / 28)), heardStone = (m) => Math.min(1, 0.12 * m);
// what is underfoot (feet.js surfaceOf) -> the step's patch
export const UNDERFOOT = { metal: 'DINO — STEP FLOOR', dirt: 'DINO — STEP EARTH', grass: 'DINO — STEP GRASS', sand: 'DINO — STEP SAND', splash: 'DINO — STEP WADING', wood: 'DINO — STEP BOARDS', planks: 'DINO — STEP HANGING BOARDS' };
// how loud a thing is, d metres off
export const loudAt = (S, d) => (S.far == null ? S.g : d >= S.far ? 0 : S.g * Math.min(1, (S.near / Math.max(d, 1e-3)) ** S.off) * Math.min(1, (S.far - d) / (S.far * 0.25)));
// THE AIR BY THE SUN'S HEIGHT e (degrees), not by the clock: all day's from 6 up, half and half as it sets, all night's from 6 below
export function airOf(e) { const k = Math.max(0, Math.min(1, (6 - e) / 12)); return { day: Math.cos(k * Math.PI / 2), night: k <= 0 ? 0 : Math.sin(k * Math.PI / 2) }; }
// THE ANIMALS THROUGH A WALL: how much of their calls you hear, by where you are and how far the door is open
export const throughDoor = (inside, door) => (inside ? 0.22 + 0.78 * Math.min(1, door * 1.4) : 1);

const VOLUME = 0.8;
// (back: a game that goes on: nothing is tried out before you are there, while everything else is being made)
export function makeSounds({ you = 'man', log = false, loud = 1, back = false } = {}) {
  let partner = you === 'man' ? 'WOMAN' : 'MAN'; const nameOf = (S) => (typeof S.patch === 'function' ? S.patch(partner) : S.patch);
  let E = null, ctx = null, master = null, echoIn = null, ready = false, waking = false; const live = new Set(), said = [], ears = { x: 0, y: 0, z: 0, rx: 1, ry: 0, rz: 0 }, missing = new Set();
  // (the engine's own code is fetched as the page loads; its context only at the first touch)
  const engine = import(PATCH_FILE).then((m) => { E = m; return m; }, (e) => { console.error('sounds: the engine did not load', e); return null; });
  const has = (name) => !!(E && E.PATCH_PRESETS[name]);
  async function wake() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; } if (waking) return; waking = true; await engine; if (!E) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); ctx.resume?.().catch(() => {});
    master = ctx.createGain(); master.gain.value = (VOLUME * loud) ** 2; master.connect(ctx.destination); const room = ctx.createConvolver(); room.buffer = E.makeImpulse(ctx, 1.6, 3.2); room.connect(master); echoIn = ctx.createGain(); echoIn.connect(room);
    // (the recorded lines had now, and each sound that takes a moment to make the first times made and let go unheard, one a frame)
    const later = new Set(Object.values(SOUNDS).filter((q) => q.later).map(nameOf)), lines = new Set(Object.values(SOUNDS).filter((q) => q.voice).map(nameOf)), names = [...Object.values(SOUNDS).map(nameOf), ...Object.values(UNDERFOOT)].filter((n) => { if (has(n)) return true; if (!later.has(n)) console.error('sounds: no Sound Lab patch ' + n); return false; });
    ready = true; makeLoop(); for (const n of names) E.loadPatchClips(ctx, E.PATCH_PRESETS[n]);
    const mute = ctx.createGain(); mute.gain.value = 0; mute.connect(master);
    // (what is only heard out on the island waits until you are out: its first makings are short, one every seventh frame)
    const warm = async (list) => { for (const n of list) for (let i = 0; i < 4; i++) { await new Promise((go) => setTimeout(go, outside ? 110 : 60)); if (has(n)) E.playPatch(ctx, null, mute, null, E.PATCH_PRESETS[n], null, {})?.stop?.(0.01); } }, outdoors = new Set(Object.values(SOUNDS).filter((q) => q.wild).map(nameOf));
    for (let i = 0; back && !outside && i < 200; i++) await new Promise((go) => setTimeout(go, 200));
    await warm(['DINO — STEP FLOOR', 'DINO — DOOR SLIDES', 'DINO — EXPERIMENT CHARGE', 'DINO — DOOR PUSHED OPEN', 'DINO — DOOR PULLED SHUT', 'DINO — AIR DAY', 'DINO — AIR NIGHT', 'DINO — EXPERIMENT FLASH', 'DINO — EXPERIMENT POWER FAILS', ...[...later].filter((n) => !lines.has(n) && !outdoors.has(n))]);
    while (!outside) await new Promise((go) => setTimeout(go, 500)); await warm(outdoors);
  }
  // YOUR PARTNER'S LINES: their recordings, two at a time once you are out, danger's first; one asked for before it is in goes next
  let outside = false, fetching = 0, speaking = null; const queue = [...LINE_NAMES];
  function fetchLines() { while (outside && ready && fetching < 2 && queue.length) { const P = E.PATCH_PRESETS[linePatch(queue.shift(), partner)]; if (!P) continue; fetching++; E.loadPatchClips(ctx, P).then(() => { fetching--; setTimeout(fetchLines, 120); }); } }
  const talking = () => { for (const v of live) if (v.S.voice) return true; return false; };
  if (typeof addEventListener === 'function') for (const ev of ['pointerdown', 'pointerup', 'keydown', 'touchend']) addEventListener(ev, wake, { capture: true, passive: true });
  if (globalThis.navigator?.userActivation?.hasBeenActive) wake();          // (made after the page was first touched, on the slides: nobody need press a second time)
  const place = (v, first) => {
    const { S, at } = v, d = at ? Math.hypot(at.x - ears.x, at.y - ears.y, at.z - ears.z) : 0, g = v.k * (at ? loudAt(S, d) : S.g), side = at && d > 0.3 ? Math.max(-1, Math.min(1, ((at.x - ears.x) * ears.rx + (at.y - ears.y) * ears.ry + (at.z - ears.z) * ears.rz) / d)) * Math.min(1, d / 1.5) : 0;
    const t = ctx.currentTime; if (first) { v.g.gain.value = g; if (v.e) v.e.gain.value = Math.sqrt(g) * S.echo; if (v.p) v.p.pan.value = side * 0.8; } else { v.g.gain.setTargetAtTime(g, t, 0.05); if (v.e) v.e.gain.setTargetAtTime(Math.sqrt(g) * S.echo, t, 0.05); if (v.p) v.p.pan.setTargetAtTime(side * 0.8, t, 0.05); }
    v.gain = g;
  };
  // one sound: its patch, where it is (null: all round), how much louder or softer (k), its knobs (values: { tone })
  function start(S, patch, { at = null, k = 1, values = null, held = false } = {}) {
    if (!has(patch)) { if (E && !S.later && !missing.has(patch)) { missing.add(patch); console.error('sounds: no Sound Lab patch ' + patch); } return null; }
    const where = typeof at === 'function' ? at : null; if (where) at = where(); if (S.far == null) at = null; if (S.tone) values = { tone: Math.random() * 1.2 - 0.6, ...(values || {}) };
    said.push({ t: performance.now() / 1000, patch, d: at ? Math.hypot(at.x - ears.x, at.y - ears.y, at.z - ears.z) : null, k, values }); if (said.length > 400) said.shift(); if (log) console.log('sound', patch);
    if (!ready || ctx.state !== 'running') return null;
    let P = E.PATCH_PRESETS[patch]; if (values) P = { ...P, nodes: P.nodes.map((n) => (values[n.id] != null ? { ...n, value: values[n.id] } : n)) };
    const g = ctx.createGain(), p = at && ctx.createStereoPanner ? ctx.createStereoPanner() : null, e = S.echo ? ctx.createGain() : null; if (p) { g.connect(p); p.connect(master); } else g.connect(master); if (e) e.connect(echoIn);
    const v = { S, at, k, g, p, e, held }; place(v, true); if (held) { g.gain.value = 0; if (e) e.gain.value = 0; } live.add(v);   // (what goes on comes in from silence)
    const over = () => { live.delete(v); if (speaking && speaking.v === v) speaking = null; setTimeout(() => { for (const n of [g, p, e]) if (n) try { n.disconnect(); } catch (_) { /* gone */ } }, 1800); }; v.looped = !!(S.loop && crackle?.buf); v.h = v.looped ? playLoop(g, e, S.loop, over) : E.playPatch(ctx, null, g, e, P, over, {}); v.where = where; return v;
  }
  // MATHWOOD'S CAMPFIRE (fireloop.js): made once, aside, as the sound wakes; every fire plays it from its own place in it and a touch faster or slower, so two never crackle alike
  let crackle = null;
  function makeLoop() { if (crackle || typeof Worker !== 'function') return; crackle = { buf: null }; try { const w = new Worker(new URL('./fireloop.js?v=1', import.meta.url), { type: 'module' }); w.onmessage = (e) => { const b = ctx.createBuffer(1, e.data.length, ctx.sampleRate); b.copyToChannel(e.data, 0); crackle.buf = b; w.terminate(); }; w.onerror = (e) => { console.error('sounds: the campfire loop was not made', e.message || e); w.terminate(); }; w.postMessage(ctx.sampleRate); } catch (e) { console.error('sounds: the campfire loop was not made', e); } }
  function playLoop(g, e, k, ended) { const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = crackle.buf; s.loop = true; s.playbackRate.value = 0.94 + Math.random() * 0.12; v.gain.value = k; s.connect(v); v.connect(g); if (e) v.connect(e); s.onended = () => { v.disconnect(); ended(); }; s.start(ctx.currentTime, Math.random() * s.buffer.duration); return { stop(t = 0) { try { s.stop(ctx.currentTime + t); } catch (_) { /* gone */ } } }; }
  let charging = null; const air = { day: null, night: null }, kept = new Map();
  const S = {
    hush: 1,          // (how much of the animals and of the island's air is heard over the rain: weather.js)
    // (how loud everything is, 0 to 1 and a little over: the settings page. In a twelfth of a second, so that it does not click)
    set loud(v) { loud = Math.max(0, v); if (master) master.gain.setTargetAtTime((VOLUME * loud) ** 2, ctx.currentTime, 0.04); }, get loud() { return loud; },
    get heard() { return ready && !!ctx && ctx.state === 'running'; }, get partner() { return partner; },
    // (somebody else goes with you after all, picked on the slides: they speak in their own voice, and its lines are had now)
    goesWith(you) { const was = partner; partner = you === 'man' ? 'WOMAN' : 'MAN'; if (partner !== was && ready) for (const q of Object.values(SOUNDS)) if (typeof q.patch === 'function' && has(nameOf(q))) E.loadPatchClips(ctx, E.PATCH_PRESETS[nameOf(q)]); },
    // (a name that is not here, or not yet: nothing is heard, and nothing said)
    play: (name, o = {}) => (SOUNDS[name] ? start(SOUNDS[name], nameOf(SOUNDS[name]), o) : null),
    keep(id, name, { at = null, k = 1, values = null } = {}) { if (!SOUNDS[name]) return null; let q = kept.get(id); if (!q) kept.set(id, (q = { v: null })); q.t = performance.now(); if (q.v && SOUNDS[name].loop && !q.v.looped && crackle?.buf) { S.stop(q.v, 0.3); q.v = null; }          /* (its loop is made now: over to it) */ if (!q.v && k > 0.001 && S.heard) q.v = start(SOUNDS[name], nameOf(SOUNDS[name]), { at, k, values, held: true }); if (q.v) { q.v.k = k; if (at) q.v.at = at; const now = (q.v.now ||= { ...(values || {}) }); for (const id in values || {}) if (Math.abs(values[id] - now[id]) > 0.004 || now[id] == null) { now[id] = values[id]; q.v.h?.setValue?.(id, now[id]); } } return q.v; },
    say(name, { at = null, k = 1, now = false } = {}) {
      if (!LINE_NAMES.includes(name)) { if (!missing.has(name)) { missing.add(name); console.error('sounds: no such line: ' + name); } return null; } const patch = linePatch(name, partner); if (!S.heard || !has(patch) || talking()) return null;
      const P = E.PATCH_PRESETS[patch], b = E.clipBuffer(E.clipsOf(P)[0]); if (!b) { const i = queue.indexOf(name); if (i >= 0) queue.splice(i, 1); if (outside || now) E.loadPatchClips(ctx, P); else queue.unshift(name); return null; }
      const v = start(spoken, patch, { at, k }); if (!v) return null; speaking = { name, secs: b.duration, v }; return { name, secs: b.duration };
    },
    get saying() { return speaking ? speaking.name : null; }, get LINES() { return LINES; },
    // (a sound cut short by whoever played it, v: what play() gave back: gone in `fade` seconds, and no longer placed or counted)
    stop(v, fade = 0.06) { if (!v || !live.has(v)) return; v.h?.stop?.(fade); live.delete(v); if (speaking && speaking.v === v) speaking = null; setTimeout(() => { for (const n of [v.g, v.p, v.e]) if (n) try { n.disconnect(); } catch (_) { /* gone */ } }, 1800); },
    // (a line spoken, by its short name: how long it is, null while this page's copy has not got it; and are these all here to be played this moment)
    secs: (name) => { const patch = nameOf(SOUNDS[name]); if (!has(patch)) return null; const f = E.clipsOf(E.PATCH_PRESETS[patch])[0], b = f && E.clipBuffer(f); return b ? b.duration : E.PATCH_PRESETS[patch].dur || 2; },
    here: (names) => S.heard && names.every((n) => { const patch = nameOf(SOUNDS[n]); return !has(patch) || E.clipsOf(E.PATCH_PRESETS[patch]).every((f) => E.clipBuffer(f)); }),
    engine, /* (for the music, tunes.js: the engine, the context, where everything goes; null until something can be heard) */ get player() { return S.heard ? { engine: E, ctx, dest: master } : null; },
    charge(on) { if (on) { if (!charging) charging = start(SOUNDS.charge, nameOf(SOUNDS.charge)) || { h: null }; } else if (charging) { charging.h?.stop?.(on === false ? 0.25 : 0.005); charging = null; } },
    cut() { if (charging) { charging.h?.stop?.(0.005); charging = null; } },
    air(open, e) { if (!S.heard) return; if (!outside && open > 0.9 * S.hush) { outside = true; fetchLines(); }          /* (open comes hushed by the rain: whoever first goes out in a storm hears people speak too) */ const want = airOf(e); for (const k of ['day', 'night']) { const g = want[k] * open; if (g > 0.001 && !air[k]) air[k] = start(SOUNDS[k], nameOf(SOUNDS[k]), { k: 0, held: true }); const v = air[k]; if (!v) continue; v.k = g; if (g <= 0.001) { v.h?.stop?.(0.4); air[k] = null; } } },
    get nightAir() { return air.night ? air.night.k : 0; },          // (how much of the night's own air is heard just now, 0 to 1: what sings in it goes by that, frogs.js)
    update(camera) { const m = camera.matrixWorld.elements; Object.assign(ears, { x: m[12], y: m[13], z: m[14], rx: m[0], ry: m[1], rz: m[2] }); for (const [id, q] of kept) if (performance.now() - q.t > 350) { kept.delete(id); S.stop(q.v, 0.5); } if (S.heard) for (const v of live) { if (v.where) v.at = v.where() || v.at; place(v, false); } },
    step: (surface, { at, k, values }) => start(FOOT, UNDERFOOT[surface] || UNDERFOOT.dirt, { at, k, values }),
    state: () => ({ heard: S.heard, ctx: ctx && ctx.state, live: live.size, said: said.slice(), air: { day: air.day && air.day.gain, night: air.night && air.night.gain } }),
  };
  return S;
}
