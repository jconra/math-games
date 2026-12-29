// YOUR ANIMALS, IN THE GAME: every number of tame.js and what goes with it (tamepage.js, mount.js, pack.js), plain data. What the animal itself does about people is the simulation's
// (labs/ecosystem-rt/tamerules.js). All of it is a STAND-IN till the game's maker says, but for what is marked as his.
import { RULES } from './rules.js?v=13';

export const TAME = {
  // how long it takes till one trusts you: by its size, a small one 3 handfuls, a Triceratops 8
  way: 'size',
  // how near its mouth the sign comes up (metres): for berries, for one of yours, and for why it will not eat just now
  near: { feed: 8, yours: 3.6, why: 4.5, beside: 3, heels: 1.4 },          // (heels: so much farther off it counts, for its sign, as soon as there is something else by you to use: reach.js. beside: or so near its side, for one so long that its mouth is farther off than that)
  // metres from its mouth, as it feeds, to your palm when you have come round to its head: while it does not know you, and when it trusts you (it comes that last step to the hand)
  gap: [0.8, 0.45],
  // seconds: the ring with the math off; from a mouthful to the question, and to the next handful; how long your hand is out for one that does not come nearer (while it looks at you, twice that)
  ring: 1.2, ask: 0.9, next: 1.0, comes: 4.5,
  // the moment it trusts you, seconds: in all, and when its nose is at you
  moment: 5.8, nose: [0.5, 4.4],
  // the pat: seconds till your hand goes to its nose, and for one slow stroke down and up; where its nose comes to (metres before you, to your right, and up)
  pat: { from: 1.4, secs: 1.5, nose: [0.47, 0.17, 1.1] },
  // one of yours that is hungry or hurt can be fed again: under these its second sign says so
  hungry: { food: 65, health: 90, low: 35, says: 'page' },          // (says: how a hungry one tells you: 'page', on its page and by the sign at it; 'word', "hungry" over it in the world too. ?hungry=word)
  // names ready to be tapped (the first one free is offered by itself), and the most letters in one
  names: ['Clover', 'Pebble', 'Juniper', 'Biscuit', 'Thunder', 'Fern', 'Acorn', 'Bramble', 'Maple', 'Boulder', 'Pickle', 'Tumble', 'Sunny', 'Moss', 'Nugget', 'Willow', 'Rocky', 'Hazel', 'Copper', 'Dusty'], longest: 12,
  // the marker over one of yours: from so far off its name goes and only the tick is left (over.js has that), and dim nearer than this
  marker: { dim: 7, most: 6, together: [14, 0.16] },          // (together: farther off than this, and nearer to another's direction than this (radians): one marker for both)
  // going with you: farther behind than this, and out of your sight for so many seconds, it has caught up when you look again (as your partner does); where: so far behind you
  behind: { far: 55, secs: 12, at: [16, 26] },
};
// WHERE A SADDLE SITS, by the model it is drawn with: `at` how far along it from the tail's tip to the nose (0..1), `bone` the bone it goes with, `size` how much bigger than for a pony; `big`: the
// long-necks' own. Not here: no saddle goes on it (a Stegosaurus has its plates, an Ouranosaurus its sail)
export const SEATS = {
  Triceratops: { at: 0.56, bone: 'chest' }, Ankylosaurus: { at: 0.6, bone: 'chest' }, Parasaurolophus: { at: 0.64, bone: 'chest' }, Corythosaurus: { at: 0.7, bone: 'chest' }, Edmontosaurus: { at: 0.64, bone: 'chest' },
  Gallimimus: { at: 0.68, bone: 'pelvis' }, Pachycephalosaurus: { at: 0.6, bone: 'pelvis' }, Brachiosaurus: { at: 0.66, bone: 'chest', tip: 0.1, size: 0.95, big: true }, Diplodocus: { at: 0.64, bone: 'chest', tip: -0.05, size: 0.8, big: true },          // (all four feet of the arch on its skin, within 3 cm)
  // (the big hunters: just before the hips, where a back that goes on two legs moves least. A Spinosaurus has its sail; raptors are too light to carry you, RIDE.least)
// tip: so much farther forward than its back slopes there (radians), low: so much deeper (share of its length), that the front of the skirt lies on it
  'Tyrannosaurus-Smart': { at: 0.62, bone: 'pelvis', tip: 0.1, low: 0.004 }, Giganotosaurus: { at: 0.62, bone: 'pelvis', tip: 0.08, low: 0.004 }, Allosaurus: { at: 0.62, bone: 'pelvis', tip: 0.16, low: 0.018 }, Albertosaurus: { at: 0.62, bone: 'pelvis', tip: 0.16, low: 0.018 },
  Carnotaurus: { at: 0.62, bone: 'pelvis', tip: 0.16, low: 0.018 }, Ceratosaurus: { at: 0.62, bone: 'pelvis', tip: 0.16, low: 0.018 },
};
// where its packs hang, by the model: [how far along it, the bone, how wide what stands up along its back is (of its length)]; behind the saddle where there is one
export const PACKS = {
  Triceratops: [0.4, 'pelvis'], Stegosaurus: [0.52, 'pelvis', 0.045], Ankylosaurus: [0.45, 'pelvis'], Parasaurolophus: [0.52, 'pelvis'], Corythosaurus: [0.58, 'pelvis'], Edmontosaurus: [0.5, 'pelvis'], Ouranosaurus: [0.6, 'pelvis', 0.04],
  Gallimimus: [0.58, 'pelvis'], Pachycephalosaurus: [0.48, 'pelvis'], Brachiosaurus: [0.48, 'pelvis'], Diplodocus: [0.48, 'pelvis'],
  'Tyrannosaurus-Smart': [0.53, 'pelvis'], Giganotosaurus: [0.53, 'pelvis'], Allosaurus: [0.53, 'pelvis'], Albertosaurus: [0.53, 'pelvis'], Carnotaurus: [0.53, 'pelvis'], Ceratosaurus: [0.53, 'pelvis'], Spinosaurus: [0.5, 'pelvis', 0.04], other: [0.5, 'pelvis'],
};
// HOW FAST EACH ONE RUNS, WITH YOU ON ITS BACK OR BEHIND YOU, AND WHAT IT CARRIES, grown: the one table of both. [so many times as fast as you run (player.js MOVE.run), so many times what you can carry (rules.js
// carry.pounds)]; so neither number of yours stands here a second time. A young one: less, by how much of its grown weight it has (runsOf, holdsOf).
// The Triceratops: DECIDED 2026-12-28 ("Maybe the 3 Horns is about the same speed, but it can haul 5x as much wood or ore than you could alone"). The others are STAND-INS in his order of things ("if you can tame a
// faster dino it can run faster, but hold less"), from how heavy and how long in the leg each kind really was: the light runners fastest, with a load like yours; the duck-bills between; the armoured ones a
// little slower than you; the long-necks slowest, and they hold most. A raptor or less is too light for a pack.
export const BEASTS = {
  Triceratops: [1, 5],
  Ankylosaurus: [0.8, 5], Stegosaurus: [0.9, 4.5], Brachiosaurus: [0.7, 15], Diplodocus: [0.8, 10],
  Edmontosaurus: [1.3, 4], Ouranosaurus: [1.2, 3], Parasaurolophus: [1.5, 3], Corythosaurus: [1.7, 3], Pachycephalosaurus: [1.7, 1], Gallimimus: [2.6, 1],
  Tyrannosaurus: [1.6, 4], Giganotosaurus: [1.7, 3.5], Spinosaurus: [1.1, 4.5], Allosaurus: [2, 2], Albertosaurus: [2.1, 2], Carnotaurus: [2.4, 1.5], Ceratosaurus: [1.9, 1],
  Deinonychus: [1.3, 0], Coelophysis: [1, 0], Oviraptor: [1.1, 0], Compsognathus: [0.6, 0], other: [1, 1],
};
export const beastOf = (name) => BEASTS[String(name || '').split(' ')[0]] || BEASTS.other;          // (a Tyrannosaurus rex is a Tyrannosaurus)
// (m: what the island says of it, isle.tame.of(id). share: how much of its grown weight it has. A young one's legs are as much shorter as the cube root of that, and so it is slower by as much; but nobody gets up on
// something to go slower than on foot at a walk)
const shareOf = (m) => (!m ? 0 : m.grow >= 1 ? 1 /* (grown: its kg is told as 8000 at the most for the heaviest) */ : m.whole > 0 && m.kg > 0 ? Math.min(1, m.kg / m.whole) : m.grow ?? 1);
export const runsOf = (m, you) => Math.max(you.walk, beastOf(m?.name)[0] * you.run * Math.cbrt(Math.max(0.001, shareOf(m))));          // metres a second; you: { walk, run }, your own (player.js MOVE)
export const holdsOf = (m) => { const lb = Math.round(beastOf(m?.name)[1] * RULES.carry.pounds * shareOf(m) / LOAD.round) * LOAD.round; return lb < LOAD.least ? 0 : lb; };          // pounds
export const milesAnHour = (v) => Math.round(v * 2.23694);
export const RIDE = {
  // it carries you once it is this heavy (kg), and not badly hurt
  least: 250,
  // how quickly it comes up to its run, or its walk, and stops (m/s each second), and how it turns: bigger ones slower, divided by the cube root of its tonnes
  gain: 3, stop: 5, turn: 1.5,
  // up or down a slope it is slower, and the heavier the more: from so many degrees on; at so many degrees more it would stand still if it were as heavy as eight tonnes; the lightest are held back by so much of that; and none goes slower than
  // your walk
  hill: { from: 8, over: 40, tonnes: 8, light: 0.4 },
  // STAND-IN: in water nothing runs: from knee deep on (so much of its length) it is slower, and with its belly in it (so much) no kind goes faster than you run on land
  water: [0.05, 0.17],
  // how far before it it looks for a way round a trunk: metres, and so many more for each metre a second
  looks: [1.5, 1.3],
  // your eyes behind it: so many metres farther back for each metre of it, and over
  back: [2, 0.27], tilt: 0.35,          // (and how far down they look from there as you get on, radians)
  // beside it, getting on or down: your eyes are on your side of it, and look no farther past it than this (radians from straight at it)
  beside: 0.7,
  // and so much higher than behind you on foot, and so much more for each metre of it: over its hips you see yourself from the waist up, and past yourself the way ahead
  // (the last: on a tall one the view is as high as your own head and so much over it, metres: lower, and your head is over the picture's upper edge; higher, and a long-neck's saddle hides you with its roof)
  lift: [0.6, 0.06, 0.15],
  // through your own eyes: how far down you look to begin with, radians: astride, and in a long-neck's seat
  eyes: [-0.2, -0.08],
  // how you sit: how far forward (radians), so much more at a run; and how your body gives: for each metre its back lifts, at most so much, and the spring of your waist
  give: { sits: 0.1, runs: 0.12, lean: 1.6, most: 0.12, spring: 90, damp: 11 },
};
// ITS PACK (how much goes in: BEASTS, above), pounds: put to a round number, and the least it is worth asking
export const LOAD = { looks: 'sides' /* or 'top': one big one across its back. ?load=top */, round: 50, least: 50, slots: 12, near: 4.4 /* metres past half its width that its pack stays open: a little more than its sign shows from */, off: 2.4 /* the board rises no farther from you than this */ };
// A HUNTER WON OVER (hunter.js; what it does itself: labs/ecosystem-rt/hunterrules.js), metres and seconds. goods: what it eats, of what you carry; byHand: up to this weight (kg) it takes it from your hand; near: how near its
// mouth the sign comes up; lay: at one asleep; nose: laid so far before its nose; stand: laid so far from the mouth of one awake, that does not know you and that nearly trusts you; arm: how far before you your hands lay it; back: steps
// back from one asleep, from one awake; looks: it looks at you after its first meal; waits: how long you wait for it to come; look: how a piece lies in the world
// (byHand: DECIDED 2026-12-28 ("with a meat eater it makes more sense to leave the food on the ground"): none from the hand, was 150)
export const HUNTER = { goods: ['fish', 'meat'], byHand: 0, near: 14, lay: 5, beside: 1.8 /* or so near its body, wherever along it */, clear: 0.95 /* so far from its side you walk round it */, nose: 0.42, stand: [5, 3.2], arm: 0.62, back: [3.4, 1.6], ask: 0.9, next: 1.2, looks: 4.5, gains: [2.5, 1] /* (going after one awake: in so many seconds you must have come so much nearer) */, waits: 45, joins: 60 /* (it comes to you when it is yours, from so near) */, /* what is heard of a sleeper: from so many kilos up; its LieDown and Sleep clips at these seconds */ heavy: 300, lands: 1.4, breathes: [1.6, 3.6], look: { meat: { size: 0.36, lies: 0.26, colour: '#e08a78' }, fish: { size: 0.5, lies: 0.14, colour: '#c8d2d8' } } };
export const moreMeals = (n) => (n === 1 ? '1 more meal' : n + ' more meals');
// how many more handfuls, or meals, till it trusts you (its trust comes rounded to three places; the smallest part of a handful is a berry, a sixth)
export const handfulsLeft = (trust, needs) => (trust >= 1 ? 0 : Math.max(1, Math.ceil((1 - trust) * needs - 0.02)));
