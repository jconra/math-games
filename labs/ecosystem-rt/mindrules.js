// THE NUMBERS OF ANIMALS THAT MIND YOU (people.js has the rules, and the page reads these too: labs/dino/minding.js). Plain data.
// ---- STAND-INS, every number of this file, and their one place: the game's maker has settled none of them yet. What he has said: "all the dinosaurs being friendly" on Friendly, raptors that test the
// fence at night on Adventure, "a Tyrannosaurus stalking around your base" in the storms on Scary, and that nobody ever dies ----
export const MIND = {
  // WHO MINDS PEOPLE AT ALL, by kind. see: how far off it notices someone (metres); room: nearer than this it gives way when it wants nothing of you; spring: from how near it comes at you, at the most and the least;
  // slow, sneak: metres a second as it walks up and as it goes low; dash: as it comes at you; harm: what a blow takes of your 100; gap: metres it keeps from a fence it walks along
  hunters: {
    raptor: { see: 38, room: 13, spring: [9, 4], slow: 1.3, sneak: 0.45, dash: 6.5, harm: [15, 20], push: 1.1, gap: 2.4, legs: [5, 9], stop: [2, 4.2], faces: true },
    midhunter: { see: 46, room: 18, spring: [12, 6], slow: 1.3, sneak: 0.7, dash: 6, harm: [28, 36], push: 1.7, gap: 3, legs: [6, 11], stop: [2.5, 5], faces: true },
    tyrant: { see: 60, room: 24, spring: [15, 8], slow: 1.2, sneak: 1.05, dash: 5, harm: [60, 60], push: 2.6, gap: 4.4, legs: [9, 15], stop: [4, 8] },
    // (it lives on fish: it never hunts anyone, and gives way as the others do)
    fisher: { see: 40, room: 18, spring: null, slow: 1.2, sneak: 0.9, dash: 4, harm: [30, 40], push: 2, gap: 3, legs: [6, 10], stop: [3, 5] },
  },
  // which of them hunt people, and when: at night, by day (the hungry ones, this share of them), by how scary it is. A kind left out never does
  hunts: { friendly: {}, adventure: { raptor: { night: 0.75, day: 0 }, midhunter: { night: 0.5, day: 0 } }, scary: { raptor: { night: 1, day: 0.7 }, midhunter: { night: 1, day: 0.6 }, tyrant: { night: 1, day: 0.5 } } },          // (Scary: "more hunters in the area", 2027-01-01)
  // by day only one whose reserves are under this share is hungry enough, by how scary it is; dark: the sun's light (0 to 1) under which it is night
  hungry: { adventure: 0.55, scary: 0.8 }, dark: 0.32,
  // A STALK IS READ BEFORE IT IS A HIT: the first look (seconds), the least time from that look to the first time it comes at you, crouched before it does, how long it goes on at the most, and how far you must get away
  // (close: the least, for somebody who stands nearer to it than it would come by itself; beside: so near its side somebody has it leave the wood it is at, metres)
  stalk: { look: [3, 5.5], least: 16, close: [6, 11], beside: 6, crouch: 1.6, most: 170, lose: 75, behind: 0.55, seen: 1.8 },
  // FACE TO FACE, those that say `faces` (a T. rex does not run from a person: it turns, calls and springs as it did) (the game's maker, 2027-01-01: "it should face the humans and make a threatening animation and growl/scream at you. And then it should either fight or run off"): somebody nearer to a hunter than this, whatever
  // it is at (metres past half its length): it turns to them, threatens and calls for so long (seconds), and then comes at them or runs. fight: how likely it comes, at night or hungry (by day it only makes a show);
  // mate: more for each of its own within `pack` metres; rush: less when you run at it; two: less when there are two of you; dared: a pack that was told to stay off, so many times as likely; run: how far, and so long till it
  // dares again (seconds); again: between two of its threats; crouch: how long it gathers itself before it springs; holds: while another of them springs it goes on threatening, so many times at the most
  face: { at: 7, show: [2.2, 3.2], fight: { adventure: 0.45, scary: 0.7 }, mate: 0.15, pack: 16, rush: 0.2, two: 0.1, dared: 0.6, run: 34, shy: 24, again: [4, 7], crouch: 0.9, holds: 2 },
  // never two at once, nor one again soon: seconds between two that come at anybody; after a blow it goes off so far (metres) and waits so long
  turn: { adventure: 14, scary: 9 }, back: { far: [10, 15], wait: [6, 12] },
  // ITS BODY AND YOURS. A spring ends where its jaws have you, its chest before you: its middle so far from yours (a share of its length, and metres), and always `bite` metres nearer than it bites from. No step of a hunter ends
  // in anybody, or goes through him. you: how far round you are; neck: how far round its neck, head and tail are; by: so much room at its side as it goes by you; aside: so fast it steps off one it turned into, metres a second; told: seconds since it was last said where you are; quick: a spring
  // may be so much quicker than its dash, to end on a whole step (not at one who runs, faster than `runs`: he gets away as he did); last: that step so long, a share of a whole one, where it can be
  body: { ends: [0.5, -0.13], bite: 0.35, you: 0.3, neck: 0.15, by: 0.25, aside: 1.2, told: 0.12, quick: 1.12, runs: 2.5, last: 0.3 },
  // one that wants nothing of you: it looks so long, gives way so far, and does not mind you again for so long (seconds)
  calm: { look: [3, 7], off: 26, again: [25, 50], friendly: 0.35 },          // (friendly: on Friendly it gives way only from this share of its `room`)
  // SOMEBODY IN ITS WAY: a plant eater that walks stops this many metres before them (and a second of its pace more), looks so long, and goes by them with so much room at its side
  way: { ahead: 3, side: 0.8, look: [1, 2.4], room: 1.7, secs: 25 },
  // PLANT EATERS WITH YOUNG (not on Friendly, not one that is fed or tame): someone nearer than this to a young one, metres; so long a warning (seconds); then a shove, unless you are so far off
  young: { near: 7, warn: 4.5, clear: 11, dash: 4, harm: [8, 12], push: 1.8, again: 40 },
  // THE LAB AND ITS FENCE: a pack or a big one drawn there. from: where one that lives far off comes out of the trees (metres from the lab; as far off it is taken home again); edge: where it first stops and looks, past the fence;
  // weak: a piece worn right through is to it as if it were so many metres nearer, one half worn half as much (they go back to where the wood gives; every piece alike, nothing would ever give way: a night's claws fall on seven of forty);
  // look, walk: seconds it stands and metres it goes between stands, round the fence; test: seconds between two that try the fence; tries: at one place; hold: how near the others keep to one another (metres)
  siege: { from: [105, 140], edge: 15, look: [2, 5.5], walk: [6, 12], test: [16, 30], claw: 3.4, leap: 1.5, tries: 2, hold: 7, open: 21, trot: 3.2, inside: 3, weak: 6 },
  // A PACK OF SMALL ONES LOOKS FOR THE WAY IN (the game's maker, 2027-01-02: "having ones on the side that are looking to see if your fence is enclosed on the edges"): none of them knows of a gap before one has stood before it. STAND-INS, the
  // numbers. legs: metres between two pushes at the wood, over: how far from it they walk; press: seconds at each; sees: from how far outside the fence one sees through an opening; hear: seconds till another that heard the call sets out;
  // peek: at the opening, head in and out again: seconds each time, so many times before it goes in, metres it steps back; shy: somebody in there this near who faces it as it stands there, eyes: for so long (seconds), and it always hisses, turns and runs, for so long (seconds); so many times and it goes home;
  // front: of two or more the first stays where it is seen, so far out from the fence, seconds between its looks; it has a try at the wood itself after so long, or when the others have been round
  scout: { legs: [3, 5.5], over: [0.7, 1.5], press: [1.2, 2.2], sees: 9, hear: [2, 6], peek: { secs: [1.8, 3.4], times: [1, 3], back: 3.4 }, shy: { at: 12, eyes: 1.8, secs: [18, 30], most: 3 }, front: { over: [4, 8], look: [3, 7], after: 70 } },
  // ONE THAT ONLY GOES ALONG WITH YOU, outside the fence: on your side of it, at your pace, and a step more after you have stopped; it tries nothing and comes in nowhere. over: metres from the wood; lag: how far you get ahead before it sets out; stop: you stand,
  // and it takes so long to (seconds), and is level with you first (level: metres); fast: no quicker than this
  follow: { over: 0.7, lag: 1.1, stop: 1, level: 1.6, fast: 4.2 },
  // ONE THAT TAKES SOMETHING FOR NO REASON (a glove): so long after it has come (seconds) it goes to it; sniff: seconds it looks at it where it lies; and then it trots off with it
  takes: { after: [16, 34], sniff: 2.6, trot: 3.4 },
  // FOOD THAT SMELLS (a rack of meat, a bait): from so near a wild one walks right up to it (metres; how far off it is smelt is the simulation's own); it gives itself so long to get there, and stands eating so long at the most (seconds);
  // one of a pack at the lab eats so many kg a second (one of the wild its own mouthfuls, till it is full), till it has had so much of its own weight, and then goes. pull: the wall by the food is to them as if it were so many
  // metres nearer; round: so often they go round by the side it is on
  meat: { near: 16, secs: 60, most: 40, bite: 0.3, fill: 0.06, pull: 8, round: 0.75 },
  // the big one leans on the wall: so long each time, seconds between; what gives, and after how many, is the page's (it knows wood from stone)
  lean: { secs: 3.2, rest: [5, 9], over: [6, 11], head: [7, 12], most: 2 },          // (most: so many pieces it pushes over in one visit, and no more: it comes in by its first hole)
  // WHAT THEY MIND: a light, a sound, something that stings. force 1: they stop at its edge and go round; less: that share of the times. A tame plant eater so many times their weight, this near, faces them down
  guard: { near: 15, times: 8, off: 45 },
  // SHUT IN, a wild one that is inside when the ring closes: it walks along the wall so far between two stands, stands so long, calls so often (metres, seconds); goes from somebody nearer than this; and once there is a way out,
  // so far past the ring before it is let be
  shut: { walk: [4, 9], look: [1.4, 4.2], call: [30, 60], room: 7, past: 12, wall: 0.9, food: 0.6 },
  // A BLOW TO ONE OF THEM: how much one can take, in the points of what hits it, by its weight: a raptor of 50 kg has 40, a three-horn about 420, a Tyrannosaurus about 550. under `limps` of it, it limps and goes for good; under
  // `flees`, or struck at all when it is light, it runs
  life: { kg: 50, points: 40, power: 0.5 }, limps: 0.35, flees: 0.7, light: 0.12, run: [18, 40],
  // frightened off: so long, so far; one of a pack at the lab comes back so many times, and then goes home
  off: { secs: 60, far: 45, most: 2 },
};
export const lifeOf = (kg) => MIND.life.points * Math.pow(Math.max(0.5, kg) / MIND.life.kg, MIND.life.power);
// what it has in mind, by what it is at (people.js, a.mi.ph): the words a page is told
export const WORD = { shut: 'shut in', out: 'leaving', watch: 'watching', giveway: 'leaving', stalk: 'stalking', stop: 'stalking', crouch: 'stalking', lunge: 'stalking', drive: 'stalking', strike: 'stalking', back: 'stalking', come: 'watching', edge: 'watching', circle: 'watching', look: 'watching', at: 'testing', follow: 'watching', snatch: 'watching', press: 'testing', nose: 'testing', peek: 'testing', test: 'testing', leap: 'testing', over: 'testing', lean: 'testing', off: 'testing', in: 'testing', prowl: 'testing', head: 'testing', fetch: 'feeding', eat: 'feeding', leave: 'leaving', flinch: 'leaving', warn: 'warning', shove: 'warning' };
