// AN ANIMAL: its genes, where it is, what it needs and what has happened to it. This file makes animals and works
// out each one's body from its genes by the cost rules (costs.js): how much it weighs, burns, how fast it runs, how
// far it senses. What animals DO is behaviour.js; what goes wrong with them is health.js.
import { G, NG } from './traits.js?v=34';
import { SPECIES, WEAPONS } from './species.js?v=37';
import { FOODS, TPD, TPY, LAND, POND, CELL, DAY_SECS, DAYX, secs } from './world.js?v=36';
import * as C from './costs.js?v=36';
import { founder } from './genetics.js?v=34';
import { capsuleOf, inObstacle } from './physics.js?v=36';
import { hash2 } from './rng.js?v=34';
import { lengthOf, kgShare, legShare } from './real.js?v=35';

export const START_FEWEST = 4, START_SHARE = 0.5;   // (a run at a smaller scale starts with at least this many of each kind)
export const STRIDE = 27;   // numbers sent to the page for each animal (see pack, below)
// what an animal is doing (the page shows these words)
export const DOING = ['idle', 'wandering', 'eating', 'going to water', 'drinking', 'resting', 'fleeing', 'stalking', 'chasing', 'fighting', 'eating a kill', 'looking for a mate', 'following its mother', 'staying with the herd', 'guarding its nest', 'heading for food', 'crossing the river', 'looking for food', 'driving off a rival', 'fishing', 'sizing up a rival', 'fighting a rival', 'calling', 'breathing at the surface'];
export const IDLE = 0, WANDER = 1, GRAZE = 2, TO_WATER = 3, DRINK = 4, REST = 5, FLEE = 6, STALK = 7, CHASE = 8, FIGHT = 9, FEED = 10, COURT = 11, FOLLOW = 12, HERD = 13, GUARD = 14, TO_FOOD = 15, CROSS = 16, SEEK = 17, RIVAL = 18, FISHING = 19, SHOW = 20, BOUT = 21, CALLING = 22, BREATHE = 23;   // (round twelve: BREATHE, a swimmer at the surface for air)

export class Animal {
  constructor() {
    this.tm = null;   // (what it is to the people who feed it: tame.js; null for an animal nobody ever fed)
    this.sl = 1;   // (how much of its pace is left to one that is drowsy of a dart: hunters.js)
    this.mi = null; this.miT = 0;   // (what it has in mind about people, while it has: people.js; and from when on it may again)
    this.id = 0; this.k = 0; this.lin = 0; this.sex = 0; this.g = null; this.alive = true; this.gen = 0;
    this.x = 0; this.y = 0; this.h = 0; this.vx = 0; this.vy = 0; this.v = 0; this.cell = 0; this.bank = 0;
    this.born = 0; this.grow = 1; this.m = 1; this.adult = 1; this.hatch = 1;
    // needs: reserves of food, water (0..1), tiredness (0..1), breath for running (0..1), the urge to mate (0..1), health (0..1)
    this.energy = 0; this.eMax = 1; this.water = 1; this.tired = 0; this.wind = 1; this.urge = 0; this.health = 1; this.gut = 0;
    // what it is doing, why, and where it is headed
    this.state = IDLE; this.why = 0; this.tx = 0; this.ty = 0; this.target = null; this.thinkAt = 0; this.until = 0; this.pace = 0; this.dayAt = 0; this.lifeAt = 0;
    // (the real-time lab's STEPS: the tick of its last step, of its next, and where it stood when the last began; it moves on
    // only on its own steps, and the page draws it moving smoothly between them)
    this.last = 0; this.next = 0; this.x0 = 0; this.y0 = 0; this.thought = 0; this.was = 0; this.climb = 0; this.route = null; this.routeX = 0; this.routeY = 0; this.routeK = 0; this.stuckN = 0; this.growK = 0;
    // its body, worked out from its genes by the cost rules (fitGenes, fitMass). The real-time lab: rates a second of the run
    // on the day clock (restSec, wSec, coldK), speeds in metres a second, turning in radians a second, bites in kg a real minute
    this.restSec = 0; this.vtop = 1; this.walk = 0.5; this.load = 0; this.fatS = 0; this.turn = 0.5; this.bite = 0; this.meatBite = 0; this.digest = 0.5; this.attn = 1; this.wSec = 0; this.eff = null; this.meatEff = 0;
    this.seeD = 0; this.seeN = 0; this.hear = 0; this.nose = 0; this.seen = 1; this.show = 0; this.strike = 0; this.tough = 1; this.heat = 0; this.hShrub = 0; this.hHigh = 0;
    this.ht = 1; this.findK = 1; this.boffRef = null; this.boffT = -1e9;   // (round ten: its height in metres; how near it must be smelt, heard or come on, against a 100 kg body; the prey it last backed off from, and when)
    this.growSteps = 1; this.lifeSteps = 1; this.endK = 1; this.sureK = -1; this.windSecs = 10; this.healDay = 0; this.len = 1; this.eats = 0; this.frontK = 1; this.frontArc = 0;
    // family
    this.mom = 0; this.dad = 0; this.momRef = null; this.kids = 0; this.nest = null; this.gravid = 0; this.mate = null; this.lastBred = -1e9; this.dependents = 0;
    // injuries, sickness, parasites (health.js)
    this.bleed = 0; this.leg = 0; this.jaw = 0; this.ribs = 0; this.limp = 0; this.lostWeapon = 0; this.wound = 0; this.sick = 0; this.immuneUntil = 0; this.worms = 0; this.scars = 0;
    // memory and learning
    this.memWx = -1; this.memWy = 0; this.memWt = 0; this.memFx = -1; this.memFy = 0; this.memFv = 0; this.memFt = 0; this.memDx = -1; this.memDy = 0; this.memDt = 0;
    this.shyOf = -1; this.shyUntil = 0; this.likes = -1; this.hitBy = null; this.hitAt = -1e9; this.homeX = 0; this.homeY = 0; this.kills = 0; this.cause = 0;
    // (round six, for the run log: where it stood at its last once-a-day look, and how full it was then)
    this.dX = -1; this.dY = 0; this.dE = 1;
    // how its injuries and sickness hold it back right now (1: not at all): speed, eating, breath
    this.slow = 1; this.eatK = 1; this.windK = 1;
    this.scentK = 0; this.wary = 0;
    // (round four: a male's ground, the male whose ground a female has settled in, a male's partner, its last contest and call)
    this.ground = null; this.grp = null; this.partner = null; this.landless = false; this.contestAt = -1e9; this.calledAt = -1e9; this.famRef = null; this.left = false; this.cBy = 0; this.cWhy = 0;
    // (calls: how many it still has to make today; the last male's call it heard, and the last call of another kind a hunter heard)
    this.callsDue = 0; this.callX = 0; this.callY = 0; this.callT = -1e9; this.caller = null; this.callGo = -1; this.preyX = 0; this.preyY = 0; this.preyT = -1e9; this.preyGo = -1; this.rivalCaller = null; this.rivalT = -1e9;
    // (round five: how its trips to carcasses have paid, 1 = in full; the trip it is on; how much hunger is driving it;
    // a carcass it was driven off and keeps away from; the hunt its mother leads that it has joined)
    this.carcPay = 1; this.trip = null; this.tripNeed = 0; this.tripFood = 0; this.tripD = 0; this.tripT = 0; this.hungerK = 0; this.overCarc = false; this.shunC = null; this.shunCT = 0; this.trips = 0;
    this.form = 0; this.food = null; this.fc = 0; this.herdN = 0; this.compN = 0; this.flies = false; this.soar = false; this.fishC = -1; this.fishShun = -1; this.fishShunT = 0; this.fishGo = -1; this.fishGx = 0; this.fishGy = 0; this.wx = 0; this.wy = 0; this.way = 0;
    this.nextStrike = 0; this.cool = 0; this.milk = 0; this.moveK = 0; this.coldK = 0; this.forestK = 0; this.reachD = 1; this.careGive = 0; this.careSteps = 0; this.smallK = 1; this.runK = 1; this.threat = null; this.shun = null; this.shunR = 0; this.kid = null; this.kidD = 0; this.kidAt = 0; this.odo = 0; this.walkE = 0; this.fw = null; this.fwWith = null; this.fwT = -1e9; this.rX = 0; this.rY = 0; this.rT = -1e9; this.drankAt = 0; this.readyAt = -1; this.leadT = -1e9; this.leadS = 0; this.askT = -1;
    // (round six: whether the last blow it took was a walk-by blow (neither it nor the striker hunting the other), and what it was doing then)
    this.hitWalk = 0; this.hitDo = 0;
    // (round thirteen: how deep it can wade (a fisher, with "The fisher and the flyers fish the sea"), its wading spot in the shallow sea and
    // one it found no way to, and since when; the sea hunter that bit it in the shallows and how long it runs from it; a swimmer's time on
    // the sand (sea.js SHORE_*), whether it is up on the dry sand, and the water it came up from or runs down to)
    this.wade = 0; this.seaSpot = -1; this.seaShun = -1; this.seaShunT = 0; this.seaFleeT = 0; this.seaThreat = null; this.shore = 0; this.dry = false; this.landX = 0; this.landY = 0;
    // (round six: the animal it is warning off with a show, and since when; a big hunter's pack takedown lasts until this step)
    this.warnOf = null; this.warnT = 0; this.tdUntil = 0; this.huntT = -1e9; this.avoidC = null;
    // (round seven: a hunter's memory of searched ground and of prey (Hunters remember); an ambush it is in; a plant eater's
    // alarm, the herd's move off after a kill, where it last saw a hunter, the nearest big armed herd animal it saw, its
    // distance to its nearest herd mate (for the log), and where its breeding ground lies while it drifts toward it)
    this.hm = null; this.ambX = 0; this.ambY = 0; this.ambUntil = 0; this.ambFail = -1e9; this.huntAmb = false;
    this.alarm = 0; this.offX = 0; this.offY = 0; this.offUntil = 0; this.offEv = null; this.hX = -1; this.hY = 0; this.hT = -1e9;
    this.gX = 0; this.gY = 0; this.gT = -1e9; this.gD = -1; this.nearD = -1; this.bgX = 0; this.bgY = 0; this.bgT = -1e9;
    this.flank = 0;   // (round seven: which side of the prey a pack mate circles to, -1 or 1; 0 straight in)
    // (round eighteen, "Full hunters lie up": where it last fed at a body, and when; the spot it chose to lie up, when, and when it set off for it)
    this.mealX = 0; this.mealY = 0; this.mealT = -1e9; this.lieX = -1; this.lieY = 0; this.lieT = -1e9; this.lieG = -1e9; this.mealC = null; this.lvC = null; this.lvT = -1e9; this.lvX = 0; this.lvY = 0; this.tbC = null; this.wyX = 0; this.wyY = 0; this.wyT = -1e9; this.wyTx = 0; this.wyTy = 0; this.wyGo = -1e9;   // (round nineteen: the body it ate from, and the place it walks off to)
    this.rK = 1;   // (round twenty, "Raptors weigh a hunter by what it is doing": how much of a danger the mid hunter it remembers seeing was, 0.1 to 1)
    // (round twenty, "Raptors seek their own": since when it has been alone (-1 not alone); where and when it last saw or heard grown raptors of its
    // species beyond its company, and their ground; the ground whose male last drove it off, and when; the ground of the pack it keeps with, since when)
    this.loneT = -1; this.kinX = 0; this.kinY = 0; this.kinT = -1e9; this.kinG = null; this.noJoinG = null; this.noJoinT = -1e9; this.withG = null; this.withT = -1e9;
    // (round twenty-one, "A pack takes in a lone male too": the ground of the pack a male was taken into; "Starving raptors go to the last herd with
    // young": where and when it last saw a herd of big plant eaters with a young, very old, hurt or sick one in it, and when a pack mate set off there)
    this.joinG = null; this.ehX = 0; this.ehY = 0; this.ehT = -1e9; this.ehK = -1; this.ehPack = -1e9; this.ehRoll = -1e9; this.ehArr = -1e9;
    // (round twenty-two: following a herd that has moved on (until when), where it last saw one of that kind, when; a lone one of its kind it goes to, to make a pack)
    this.efUntil = -1e9; this.efX = 0; this.efY = 0; this.efT = -1e9; this.guB = null; this.guT = -1e9; this.drX = 0; this.drY = 0; this.drT = -1e9;
    // (round twenty-three: the breeding season a female came ready in and when ("The leader mates first"); who she last mated with and in which season;
    // a starving raptor set on going to its pack first (until when) and when it last weighed it ("A starving raptor goes to its pack first"))
    this.rdyS = -1e9; this.rdyT = -1e9; this.matedBy = 0; this.matedS = -1e9; this.pfUntil = -1e9; this.pfRoll = -1e9;
    // (round twenty-six, raptor packs: when it last ran from a bigger hunter and the body it ran from; where it last saw its pack and when; the
    // bigger hunter its pack makes a show at, and since when; a hunter's roll on a show made at it; whether it hides from this hunter; the brother
    // or sister it left home with; the prey it gathers its pack for, who called it, since when; its part in a hunt that cuts one out of a herd)
    this.fbT = -1e9; this.fbC = null; this.pkX = -1; this.pkY = 0; this.pkT = -1e9; this.shOf = null; this.shT = -1e9; this.sgT = -1e9; this.sgWin = false;
    this.hdR = -1; this.hdOK = false; this.sibRef = null; this.gaP = null; this.gaBy = null; this.gaT = -1e9; this.gaNo = null; this.gaNoT = -1e9;
    this.role = 0; this.drPh = 0; this.drT = -1e9; this.drBy = null; this.drX = 0; this.drY = 0; this.cutT = -1e9; this.shRoll = -1e9; this.gaJ = -1; this.gaCall = -1e9; this.sgSeen = -1e9;
    // (round twenty-eight, "A pack's boldness grows with its size": a hunter's meetings with raptor packs (meetOf), and how many raptors stood in the last show, for its card)
    this.mts = null; this.pkN = 0;
    // (round twenty, "Duck-bills raise the alarm": the hunter a herd mate's alarm told it of, and when; when it last gave the alarm itself)
    this.alarmBy = null; this.alarmT = -1e9; this.alarmGT = -1e9;
    // (round eighteen, the small kinds: the ground it is going to, away from raptors, until when and why; the last killing of its family it
    // took in; the places its family was killed, x and y in turn (null until there is one))
    this.awX = 0; this.awY = 0; this.awUntil = -1e9; this.awWhy = 0; this.leaveEv = null; this.bad = null; this.rV = 0;   // (rV: how fast the raptor it last noticed can run)
    // (round eight: where it hatched (-1: one of the run's first animals), where it remembers seeing the most mates, how many and
    // when, its own breeding ground when "Where the ground is" makes one, since when a fed male has had no ready female in reach,
    // and when its story last told of setting out for its ground)
    this.bornX = -1; this.bornY = 0; this.bornB = 0; this.mgN = 0; this.mgX = 0; this.mgY = 0; this.mgT = 0; this.mgB = 0; this.pg = null; this.noMateAt = -1; this.toldGround = -1e9;
    // (round eight: the mother standing guard over it, and when; the hunter a mother last stood against)
    this.guardBy = null; this.guardT = -1e9; this.standOf = null; this.sideStrike = 0; this.sideN = 1;
    // (round two: the last ready female's call a male heard (where, when, who); a mother's young that grew up, and its mother)
    this.fcallX = 0; this.fcallY = 0; this.fcallT = -1e9; this.fcaller = null; this.raised = 0; this.mother = null; this.life = null;
    // (round two: when it was last roused from sleep by a hunter, and by which)
    this.rouseT = -1e9; this.rouser = null;
    // (round two: its body, a capsule (physics.js): half its straight part and its radius, metres)
    this.bodyS = 0; this.bodyR = 0;
    // (round two: where it last found no way to, from where, and when)
    this.noWayT = -1e9; this.noWayX = 0; this.noWayY = 0; this.noWayAx = 0; this.noWayAy = 0;
    this.progT = 0; this.progX = 0; this.progY = 0; this.progTx = -1e9; this.progTy = -1e9; this.progLast = -1e9; this.wedged = 0; this.reRouteT = -1e9; this.skX = 0; this.skY = 0; this.skT = -1; this.skN = 0; this.skGo = 0; this.skDone = false; this.squeezeT = -1e9; this.nwHuntT = -1e9; this.nwHuntX = 0; this.nwHuntY = 0;   // (round four: getting nowhere on its way)
    // (round three: the last rival or mate it found no way to, and until when it leaves that one be)
    this.nwRef = null; this.nwUntil = -1e9; this.letGo = []; this.blockN = 0; this.squeezeT = -1e9;
    // how strong each need was when it last chose what to do (for its card): fear, thirst, hunger, rest, mate
    this.uFear = 0; this.uThirst = 0; this.uHunger = 0; this.uRest = 0; this.uMate = 0;
    this.story = null;
    this.inW = 0; this.inWT = -1e9; this.inX = 0; this.inY = 0; this.inF = 1e9; this.inFT = -1e9; this.inNo = -1e9; this.flH = 0; this.flT = -1e9;   // (round twenty-seven, "Young fishers": how deep it may go now, in the water to be safe or after one there (0: not in the water); when it last needed to; where it went in)   // (what has happened to it (story.js): here so every animal has the same shape from the start, which the browser reads quicker)
  }
}

// (round five: the share of its span a body lasts, from a number u in 0..1. The old daily roll's death chance, rate 1/(0.1 span) times
// e^((age - span)/(0.1 span)) from three-quarters of the span on, leaves alive at age t a share e^-(e^x - e^-2.5), x = (t - span)/(0.1 span):
// so the age with u of them still alive is span (1 + 0.1 ln(e^-2.5 - ln u)). Half are gone by 0.97 of the span, nine in ten by 1.07)
export const endShare = (u) => 1 + 0.1 * Math.log(Math.exp(-2.5) - Math.log(Math.max(1e-9, u)));
// (round five: how far into its failing days an animal is, 0 none yet to 1 its time is up: the last "The very old fail" days before
// its end. Round six: its end is endK of its span and "The very old live on" days more; with "No death of old age" it holds at 1)
export const endTick = (sim, a) => a.endK * a.lifeSteps + sim.T.oldLate * TPD;
// (round ten, "Old age, a share of life": the game's maker, "Old age as a share of each kind's life, for example its last half ... It
// should probably be a percentage." Above 0, its failing days are that share of its own life (hatching to its end), not a fixed
// number of days for every kind: a runner of 7 years and a tyrant of 13 both fail through the same share of their lives, a short-lived
// kind no longer fails from its first year. How far into its old age it is runs from 0 to 1 evenly, and its body fails with it)
export const failOn = (T) => T.oldShare > 0 || T.oldFail > 0;
export function failOf(sim, a) {
  const T = sim.T; if (!failOn(T) || a.grow < 1 || (a.tm !== null && a.tm.tame)) return 0;          // (one that trusts someone does not fail with age: tame.js)
  const end = endTick(sim, a), W = T.oldShare > 0 ? T.oldShare * end : T.oldFail * TPD, left = end - (sim.tick - a.born);
  return left >= W ? 0 : left <= 0 ? 1 : 1 - left / W;
}
// (what depends only on its genes and the cost table: done at birth, and again for everyone when the table changes)
// (round sixteen, "Each species lives by its own weight and speed": each species' two shares against its kind's first species (real.js
// kgShare, legShare; [1, 1] for the first). With it on, an animal's grown weight is its genes' weight times its species' weight share,
// so its food, strength, growing up, eggs and walking cost follow by the rules as for any kind; its top and walking speeds take the leg
// share on top of the weight curve; its length is its species' real length. The one place the engine reads them)
export const ownBody = (T) => T.speciesBody > 0 && T.ownSpecies > 0;
const FORM_K = SPECIES.map((sp) => (sp.forms || [[sp.real, 1]]).map((f) => [kgShare(sp.real, f[0]), legShare(sp.real, f[0])]));
export const formShares = (T, k, f) => (ownBody(T) && SPECIES[k].forms && SPECIES[k].forms.length > 1 ? FORM_K[k][(f | 0) < FORM_K[k].length ? f | 0 : 0] : null);
// (round seventeen: the little scavenger runs at the speed a study worked out for Compsognathus, 64 km/h; every other kind 1)
export const runK = (T, sp) => (sp.runT && T[sp.runT] > 0 ? T[sp.runT] : 1);
// (a species' usual grown weight in this run, and its grown length at a weight: its kind's, or with its own numbers its own)
export const formAdult = (sp, f, T) => { const s = formShares(T, SPECIES.indexOf(sp), f); return s ? kindAdult(sp, T) * s[0] : kindAdult(sp, T); };
export const formLen = (sp, f, kg, T) => { const s = formShares(T, SPECIES.indexOf(sp), f); return s ? lengthOf(sp.forms[f | 0][0], kg, kindAdult(sp, T) * s[0]) : kindLen(sp, kg, T); };
// (its family size against its kind's by the family rule (costs.js familyOf: weight to minus "Big kinds have smaller families"))
export const formFamily = (T, k, f) => { const s = formShares(T, k, f); return s ? Math.pow(s[0], -T.familyPower) : 1; };
export function fitGenes(sim, a) {
  const g = a.g, T = sim.T, sp = SPECIES[a.k], fs = formShares(T, a.k, a.form);
  a.adult = C.adultMass(g, T); if (fs) a.adult *= fs[0];
  a.hatch = C.clutchOf(a.adult, g, T).each;
  a.load = C.loadOf(g, T); a.fatS = C.fatShareOf(g, T);
  a.digest = C.digestOf(g, T); a.attn = C.attentionOf(g, T); a.wSec = C.waterUse(g, T) / DAY_SECS;
  // (round seven: "Runners grow up fast" shortens the growing of a kind whose defence is speed)
  a.growSteps = C.growYears(a.adult, sp.buff && T.domeTough > 0 && T.domeWay > 0 ? domeGenes(T, sp, a, GE, 1) : g, T) * TPY * (sp.growFast && T.fastYoung > 0 ? 1 - sp.growFast * T.fastYoung : 1);
  // (the real-time lab: its span is growing up and then its real breeding years, the game's maker's "about 10 wet seasons")
  a.lifeSteps = a.growSteps + C.lifeYears(a.adult, g, T) * TPY;
  // (round five, "The very old fail": the share of its span at which its time runs out, its own, drawn from its number and the run's
  // seed on the very odds of the old daily roll (a death chance that climbs steeply from three-quarters of the span: most go near
  // the end, a few earlier, a few later), without touching the run's random numbers. Only used with "The very old fail" above 0)
  a.endK = endShare(hash2(a.id, 7919, sim.seed));
  a.show = C.displayOf(g, T); a.careGive = C.careShare(g, T); a.careSteps = T.careDays * g[G.care] * a.growSteps;
  // what it gets from each food: its species' diet, widened (and thinned) by its diet range
  if (!a.eff) a.eff = new Float32Array(FOODS.length);
  let eats = 0;
  for (let f = 0; f < FOODS.length; f++) { const e = C.dietOf(sp.eats[FOODS[f]] || 0, sp.stretch[FOODS[f]] || 0, g, T); a.eff[f] = e; if (e > 0.12) eats |= 1 << f; }
  a.eats = eats;
  fitMass(sim, a);
}
// (round eight, THE DOME AT PUBERTY. The game's maker: "For the domes lets just start calculating the dome drawbacks once it hits
// puberty and gets the benefit of the dome. Or we can just not have so many drawbacks... it can still run as fast. And if it's
// just bone it doesn't really consume a bunch more calories." With "Dome-heads fight back" on and "The dome comes in" above 0, the
// attack and armour it adds (the dome) are not there while it grows up, neither their good nor their cost: they come in when it
// is grown, old enough to breed. At 2 the dome then costs no speed and only "Food for the dome" of its food. Boldness, which costs
// nothing, is its temper from the egg)
const GE = new Float32Array(NG), GF = new Float32Array(NG), GW = new Float32Array(NG);
const buffOf = (T, sp, key) => (sp.buffT && sp.buffT[key] ? T[sp.buffT[key]] : sp.buff[key]) * T.domeTough;
function domeGenes(T, sp, a, out, share) {
  // (its genes less `share` of the dome's attack and armour: 1 none of it, 0 all of it)
  const g = a.g; out.set(g); for (const key of ['attack', 'armour']) if (sp.buff[key]) out[G[key]] = Math.max(0, g[G[key]] - buffOf(T, sp, key) * share);
  return out;
}
// (the genes its body is worked out from: `ge` what it has (the young without the dome), `gf` what it pays food for, `gw` what it carries)
function bodyGenes(T, sp, a) {
  const g = a.g; if (!sp.buff || !(T.domeTough > 0) || !(T.domeWay > 0)) return [g, g, g];
  if (a.grow < 1) { const ge = domeGenes(T, sp, a, GE, 1); return [ge, ge, ge]; }
  if (T.domeWay < 1.5) return [g, g, g];
  return [g, domeGenes(T, sp, a, GF, 1 - T.domeBone), domeGenes(T, sp, a, GW, 1)];
}
// (what depends on its weight right now: done once a day as it grows)
export function fitMass(sim, a) {
  const g = a.g, T = sim.T, sp = SPECIES[a.k], [ge, gf, gw] = bodyGenes(T, sp, a), fs = formShares(T, a.k, a.form);
  const m = C.massAt(a.hatch, a.adult, a.grow);
  a.m = m; a.eMax = C.reservesOf(m, g, T); if (a.energy > a.eMax) a.energy = a.eMax;
  // (round two: "Hunters burn less"; 64 is meat in the diet bits. Round nine: a hunter's own number, "Tyrants burn less", "Raptors burn less")
  const meatK = (a.eats & 64) !== 0 ? C.meatShare(T, sp) : 0;
  a.restSec = C.restFoodOf(m, gf, T, meatK) / DAY_SECS;
  // (old age: from three-quarters of the way through its span it slows and weakens)
  const age = (sim.tick - a.born) / a.lifeSteps, oldF = age > 0.75 ? Math.min(1, (age - 0.75) / 0.25) : 0, old = 1 - T.oldAge * oldF;
  // (round four, "The old are frail": its toughness and breath fall too, so a hunter weighing the herd picks it out)
  // (round five, "The very old fail": in its last days its running, strength, breath and toughness fail on top of that)
  const fail = 1 - T.oldFailBy * failOf(sim, a);
  const frail = (1 - T.oldFrail * oldF) * fail;
  a.vtop = C.topSpeed(m, gw, T, a.fatS * (a.energy / a.eMax), a.grow) * old * fail; a.walk = C.walkOf(m, T, a.vtop);
  if (fs) { a.vtop *= fs[1]; a.walk = C.walkOf(m, T, a.vtop / fs[1]) * fs[1]; }   // (round sixteen: its species' legs)
  a.runK = runK(T, sp); a.vtop *= a.runK;   // (round seventeen, "Little scavenger's top speed", "Raptors' top speed": flat out only; its walk and trot are as they were (speedFor))
  // (round six, "No death of old age": the game's maker's "they would never die of old age, but just get slower and weaker". Its
  // body holds at its weakest once its failing days are through, with a floor: it still walks at "Walking speed" (its top speed at
  // least that much above a walk), so it can still go to food and water)
  if (T.oldNever > 0 && fail < 1) { const vw = C.walkOf(m, T, 1e9); if (a.vtop < vw / 0.85) { a.vtop = vw / 0.85; a.walk = C.walkOf(m, T, a.vtop); } }
  a.turn = C.turnRate(m, g, T); a.bite = C.biteRate(m, T); a.meatBite = C.meatRate(m, T);
  const h = C.heightOf(m, g); a.hShrub = C.shrubReach(h); a.hHigh = C.highReach(h); a.ht = h;
  // (round ten, "Small bodies are hard to find": a body under 100 kg is smelt, heard and come upon from nearer, by its weight to this power)
  a.findK = T.smallFind > 0 ? Math.min(1, Math.pow(Math.max(0.01, m) / 100, T.smallFind)) : 1;
  if (sp.small === true && T.smallHide > 0) a.findK /= 1 + T.smallHide;   // (round twelve, "Small kinds hide more easily": smelt, heard and come upon from nearer still)
  a.seeD = T.sight * 0.92 * g[G.daySight] * (1 - T.glare * g[G.nightSight]); a.seeN = T.sight * 0.92 * g[G.nightSight];
  a.hear = C.hearingOf(g, T); a.nose = C.smellOf(g, T); a.seen = C.seenOf(m, g, T); a.heat = C.heatHold(m, g, T);
  a.windSecs = T.windSecs * (0.3 + 1.4 * g[G.stamina]) * frail;
  // (a blow's force and a body's toughness both go with weight to the two-thirds, as muscle and bone do)
  a.strike = (0.2 + ge[G.attack]) * Math.pow(m, 0.67) * (a.lostWeapon ? T.lostWeapon : 1) * old * fail;
  // (THE GAME'S MAKER'S ARMOUR RULE, the real-time lab: "I'd still give like 15% armor for a small adult dinosaur, with a baby dino
  // having 0%... Only like an ankylosaurus will have good armor values all the way around." A grown body stops "A grown body stops"
  // of a blow from any side, its Armour gene more on top ("Armour blocks", by the gene squared, so only the heavily armoured stop
  // much), a hatchling nothing, rising as it grows. A kind with a guarded front (the three-horn's frill: Species) stops its own
  // share on its front arc once grown (frontK: what is left of a front blow against what is left of any other))
  const gw0 = Math.min(1, a.grow), side = 1 - (1 - T.armourAll * gw0) / (1 + T.armourGene * ge[G.armour] * ge[G.armour] * gw0);
  // (round two, "A three-horn's health": a kind may carry a share of the usual health, through its toughness: a blow takes that much more of it)
  a.tough = Math.pow(m, 0.67) / (1 - side) * (sp.healthT ? T[sp.healthT] : 1) * frail; a.frontK = 1; a.frontArc = 0;
  if (sp.front) { const fr = Math.max(side, sp.front * Math.min(1, a.grow * 1.5)); a.frontK = (1 - fr) / (1 - side); a.frontArc = sp.frontArc; }
  // (round eight, THE DOME AS THE GAME'S MAKER MEASURED IT: "the dome head has 80% armor from the front 60 degrees. The sides have
  // minimal armor... I'd still give like 15% armor for a small adult dinosaur, with a baby dino having 0%". A dome-head's body then
  // stops "Armour on the sides" of a blow from anywhere, nothing at hatching, rising as it grows; once grown the dome stops "The
  // dome stops" of a blow on its front arc (frontK: what is left of a front blow against what is left of any other)
  if (sp.dome && T.domeHis > 0 && T.domeTough > 0 && T.domeWay > 0) { const side = T.domeSide * Math.min(1, a.grow); a.tough = Math.pow(m, 0.67) / (1 - side) * frail; a.frontK = 1; if (a.grow >= 1) { a.frontK = (1 - T.domeFront) / (1 - side); a.frontArc = T.domeArc; } }
  a.healDay = T.heal * (0.3 + g[G.healing]) * C.paceOf(g, T);
  // (round twelve, WALKING COSTS WHAT THE TABLE SAYS: since round one this read "T.moveFood / 1000 * ...", the day's multiple left
  // out and a "/1000" kept from the old lab (where distance was counted in thousands of map units), so a metre walked cost about
  // 48,000 times less than "Food to move" says. Now a metre costs the table's kcal, counted the day's multiple (as costs.js moveFood),
  // times "Walking cost" (1 = the table's own value, 0 = walking free). The sea's swimmers keep the old cost: the sea stays as it was)
  a.moveK = (sp.sea ? 1 / 1000 : DAYX * T.walkCost) * T.moveFood * Math.pow(m * (1 + (gw === g ? a.load : C.loadOf(gw, T)) + a.fatS * (a.energy / a.eMax)), T.movePower) * (meatK > 0 && T.moveMeat > 0 ? meatK : 1);   // (round two: "Hunters burn less" walking too, with "... and on the move")
  a.coldK = C.coldFood(m, gf, T, 1) / DAY_SECS;
  // (thick forest slows a big body more than a small one; insects only feed small bodies)
  a.forestK = T.forestSlow * Math.max(0, Math.min(1, Math.log10(Math.max(1, m) / 50) / 2.3));
  a.smallK = Math.min(1, Math.pow(T.smallFood / Math.max(0.05, m), 0.7));
  // (its length in metres, nose to tail. Round eleven, real sizes: its kind's real grown length (the size table, real.js), by its own
  // weight against its kind's usual grown weight to the one-third. Before, one power law of weight for every kind drew a club-tail
  // 8.3 m long (a real Ankylosaurus 6.25) and a long-neck 17 m (a real Brachiosaurus 21))
  a.len = fs ? lengthOf(sp.forms[a.form | 0][0], m, kindAdult(sp, T) * fs[0]) : kindLen(sp, m, T);   // (round sixteen: its species' own real length)
  a.reachD = a.len * 0.55 + 2;
  // (round two: its body, a capsule from hips to chest along its heading: half the straight part and the radius, physics.js)
  [a.bodyS, a.bodyR] = capsuleOf(a.len, sp.shape.body);
  // (the scent it leaves in a fortieth of a day (the old lab's step): more from a big body)
  a.scentK = 0.03 * Math.pow(m / 400, 0.4);
}

// (round eleven: an animal's length from its kind's real length; `kindAdult` the kind's usual grown weight in this run, from its
// own size and growing-time genes as costs.js adultMass weighs them)
export const kindAdult = (sp, T) => C.MASS_SMALL * Math.pow(C.MASS_BIG / C.MASS_SMALL, sp.g[G.size]) * (1 + T.growBonus * (sp.g[G.growTime] - 0.5));
export const kindLen = (sp, kg, T) => lengthOf(sp.real, kg, kindAdult(sp, T));

export function formFor(sp, id) {
  const F = sp.forms; if (!F || F.length < 2) return 0;
  let tot = 0; for (const f of F) tot += f[1];
  let x = hash2(id, 7177, 31) * tot; for (let i = 0; i < F.length; i++) { x -= F[i][1]; if (x < 0) return i; }
  return F.length - 1;
}
// (round fourteen, "Species keep to their own" (the game's maker: "I'd like them to each have their own families and only mate with the
// same species"): a species that started with one sex would be dead at the start, so a kind's starting animals are dealt out like cards:
// most common species first, each in turn gets the next female and the next male, as far as the starting animals go; the rest go round
// again. Only as many species start as there are pairs: on the island the duck-bill and the mid hunter start 5 animals (3 females, 2 males)
// for 4 species, so only their two most common start (Parasaurolophus and Corythosaurus; Allosaurus and Albertosaurus, the first of the
// three at a fifth each), and the others are not there at all. No random numbers: the run's dice fall as without it. Returns true if it dealt.)
// (round fifteen, with "A room for each species": `turn` { seed, k } turns the order with the run's number instead, so which species start
// and which is dealt first change from run to run (the game's maker: "rotate through the various species if the island can't support all of
// them"). The species dealt first gets the kind's grown pair (addHerds makes it first); the others the animals of any age, so the turn
// also shares the grown and the young starters fairly between the species (round fourteen's fault: its second species mostly started young))
export function dealForms(sp, made, turn = null) {
  const F = sp.forms; if (!F || F.length < 2 || !made.length) return false;
  const fem = made.filter((a) => a.sex === 1), mal = made.filter((a) => a.sex === 0), n = Math.max(1, Math.min(F.length, fem.length, mal.length));
  const order = turn ? turnOrder(F.length, n, turn.seed, turn.k) : F.map((f, i) => i).sort((p, q) => F[q][1] - F[p][1] || p - q);
  fem.forEach((a, i) => { a.form = order[i % n]; }); mal.forEach((a, i) => { a.form = order[i % n]; });
  return true;
}
// (round fifteen: which `n` of a kind's `nf` species start, in which order, from the run's number alone (no dice). The run's number
// steps a point round a circle by the golden ratio (runs with numbers side by side land far apart, and over many runs the points cover
// the circle evenly); the circle is cut into nf x (nf-1) x ... pieces, one for each choice, laid out so that every nf pieces side by
// side start each species once in each place: the first species dealt is the piece's number round the nf, the others come after it at
// gaps of 1 to nf-1 (the duck-bills: 0 then 1, 1 then 2, 2 then 3, 3 then 0, then 0 then 2 ...). So over many runs each species starts
// equally often and is as often first (the grown pair). `k` the kind, so the kinds do not turn in step)
export function turnOrder(nf, n, seed, k) {
  let Q = 1; for (let i = 0; i < n - 1; i++) Q *= nf - 1 - i;
  const x = seed * 0.6180339887498949 + k * 0.7548776662466927, u = x - Math.floor(x), idx = Math.min(nf * Q - 1, Math.floor(u * nf * Q));
  const first = idx % nf, gaps = Array.from({ length: nf - 1 }, (_, i) => i + 1), out = [first]; let r = Math.floor(idx / nf);
  for (let pos = 0; pos < n - 1; pos++) { Q /= nf - 1 - pos; const d = Math.floor(r / Q); r -= d * Q; out.push((first + gaps.splice(d, 1)[0]) % nf); }
  return out;
}
// (round fourteen, for the labs: how many of each species inside each kind that has several, from a frame's packed animals (slot 6 the
// kind, slot 24 the species): { kind index: [how many of each, in species.js order] }; and that as one line of words)
export function formCounts(buf, n) {
  const out = {}; for (let k = 0; k < SPECIES.length; k++) { const F = SPECIES[k].forms; if (F && F.length > 1) out[k] = new Array(F.length).fill(0); }
  if (buf) for (let i = 0, o = 0; i < n; i++, o += STRIDE) { const c = out[buf[o + 6] | 0]; if (c) c[buf[o + 24] | 0]++; }
  return out;
}
export const formLine = (k, c, name = (x) => x) => SPECIES[k].name + ': ' + SPECIES[k].forms.map((f, i) => name(f[0]) + ' ' + (c[i] || 'none')).join(', ');
export function makeAnimal(sim, k, lin, genes, x, y, grow) {
  const a = new Animal(), rng = sim.rng;
  // (a hatchling's sex is a coin toss, unless "Babies balance the sexes" tilts it toward the sex its kind is short of)
  a.id = sim.nextId++; a.k = k; a.lin = lin; a.g = genes; a.sex = rng.next() < (grow === 0 && sim.pMale ? sim.pMale[k] : 0.5) ? 0 : 1;
  a.x = x; a.y = y; a.h = rng.next() * 6.283; a.homeX = x; a.homeY = y; a.cell = sim.world.cellAt(x, y); a.bank = sim.world.bank[a.cell];
  a.grow = grow; a.energy = 1e9; a.flies = !!SPECIES[k].flies; a.lastBred = sim.tick - Math.round(rng.next() * TPY);
  // (round eleven, MORE SPECIES IN A KIND: which of its kind's species it is drawn as (species.js forms), a look and a size inside
  // its kind that the engine does not weigh. A starting animal's by its own number, not the run's dice, so every run's rolls are as
  // before; a hatchling takes its mother's (breeding: the nest's))
  a.form = formFor(SPECIES[k], a.id);
  fitGenes(sim, a);
  a.born = sim.tick - Math.round(grow * a.growSteps); a.drankAt = sim.tick;
  // (its first step comes within a few seconds; its once-a-day and once-a-twentieth-of-a-year turns at its own point of the day)
  a.energy = a.eMax * (grow > 0 ? 0.7 : 1); a.water = grow > 0 ? 0.6 + 0.4 * rng.next() : 1; a.thinkAt = sim.tick + rng.int(secs(8));
  a.last = sim.tick; a.next = sim.tick + 1 + rng.int(8); a.x0 = x; a.y0 = y; a.dayAt = sim.tick + 1 + rng.int(TPD); a.lifeAt = sim.tick + 1 + rng.int(Math.max(1, Math.round(TPY / 20)));
  return a;
}

// ---- the animals a run starts with: each species in a few herds, on both banks, of all ages ----
export function populate(sim) {
  const w = sim.world, rng = sim.rng;
  for (let k = 0; k < SPECIES.length; k++) {
    // (round twelve: the sea's kinds are put in the sea by sea.js, after every land kind, with the sea's own dice)
    const sp = SPECIES[k], set = sim.S.species[sp.id]; if (!set || !set.on || sp.sea) continue;
    const lin = sim.addLine(k, -1), base = sim.lines[lin].base;
    // (at a smaller scale the run starts with that share of half the kind's usual settled numbers, never fewer than START_FEWEST
    // of any: at full scale a run starts at about a third of what the land settles at and grows into it; started at the full
    // usual numbers a small run's herds overran its land in the first years and crashed, and its hunters starved with them.
    // A kind with no usual number starts with that share of its start)
    // (the real-time lab: the number set for it, else its family by the family rule, on any land)
    let n = set.n > 0 ? Math.round(set.n) : C.familyOf(C.adultMass(base, sim.T), sim.T);
    // (round fifteen, "All four species start", on since round seventeen: a kind of several species starts with a female and a male of each)
    if (sim.T.allSpecies > 0 && sim.T.ownSpecies > 0 && sp.forms && sp.forms.length > 1) n = Math.max(n, 2 * sp.forms.length);
    addHerds(sim, k, lin, base, n);
  }
}
export function addHerds(sim, k, lin, base, n, at) {
  // (big animals start in small groups spread over the map, small ones in big herds)
  // (the real-time lab: on the island, a kind starts as one family; on the lab's own land with its river, one on each bank)
  const w = sim.world, rng = sim.rng, sp = SPECIES[k], big = C.adultMass(base, sim.T) > 1000, herds = at ? 1 : sim.S.world.river && !w.island && n >= 4 ? 2 : 1;
  // (a herd starts on land within reach of water that lasts the year; fish eaters right by it)
  const landCell = (bank) => { for (let tries = 0; tries < 2000; tries++) { const c = rng.int(w.N); if ((w.type[c] === LAND) && (bank < 0 || w.bank[c] === bank) && w.dry.d[c] < (sp.eats.fish ? 4 : 10) && w.canWalk((c % w.W + 0.5) * CELL, (Math.floor(c / w.W) + 0.5) * CELL, { m: C.adultMass(base, sim.T) }) && (tries > 1500 || w.onMain((c % w.W + 0.5) * CELL, (Math.floor(c / w.W) + 0.5) * CELL, C.adultMass(base, sim.T)))) return c; } return -1; };
  const made = [];
  for (let hI = 0; hI < herds; hI++) {
    let cx, cy;
    if (at) { cx = at[0]; cy = at[1]; } else { const c = landCell(sim.S.world.river ? hI % 2 : -1); if (c < 0) continue; cx = (c % w.W + 0.5) * CELL; cy = (Math.floor(c / w.W) + 0.5) * CELL; }
    const count = Math.floor(n / herds) + (hI < n % herds ? 1 : 0), spreadR = 30 + 7 * Math.sqrt(count);
    for (let i = 0; i < count; i++) {
      let x = cx, y = cy;
      for (let tries = 0; tries < 12; tries++) {
        x = cx + rng.gauss() * spreadR; y = cy + rng.gauss() * spreadR;
        if (x < 2 || y < 2 || x > w.width - 2 || y > w.height - 2) continue;
        // (round four: on the island, on the same stretch of ground as the family's middle: round three's starts scattered a duck-bill
        // pair of one family into a pocket of open ground ringed by slopes too steep for them, with no water, and they died of thirst there)
        const t = w.type[w.cellAt(x, y)]; if ((t === LAND || t === POND) && w.canWalk(x, y, { m: C.adultMass(base, sim.T) }) && (!w.island || w.stretchAt(x, y, C.adultMass(base, sim.T)) === w.stretchAt(cx, cy, C.adultMass(base, sim.T)))) break;
      }
      if (x < 2 || y < 2 || x > w.width - 2 || y > w.height - 2 || (w.island && w.stretchAt(x, y, C.adultMass(base, sim.T)) !== w.stretchAt(cx, cy, C.adultMass(base, sim.T)))) { x = cx; y = cy; }
      // (the real-time lab, a SETUP (the game's maker: "set the dinosaurs up so they are pretty happy and life is good"): every family
      // starts with a grown female and a grown male in the prime of life, so it can breed; the rest of any age)
      const pair = !at && i < 2 && count >= 2;
      const a = makeAnimal(sim, k, lin, founder(base, rng, sim.S.genetics.spread), x, y, pair || rng.next() < 0.55 ? 1 : 0.03 + 0.97 * rng.next());
      if (pair) a.sex = i === 0 ? 1 : 0;
      // (round three: and the rest of the family half females, half males, a female first: round two's coin toss started a
      // duck-bill family with one female and four males, and when a hunter took her the kind was gone by its sixth year)
      else if (!at && count >= 2) a.sex = i % 2 === 0 ? 1 : 0;
      // (with trees and boulders that block: a body never starts inside one it cannot pass; it is moved to open ground nearby. Only
      // then are more random numbers drawn, so a run with them off is the same as before)
      if (w.obstacles && sim.T.trees > 0 && inObstacle(w.obstacles, sim.T, a.x, a.y, a.h, a.bodyS, a.bodyR, a.m)) {
        for (let tries = 0; tries < 60; tries++) { const nx = cx + rng.gauss() * spreadR, ny = cy + rng.gauss() * spreadR;
          if (nx < 2 || ny < 2 || nx > w.width - 2 || ny > w.height - 2 || !w.canWalk(nx, ny, a) || inObstacle(w.obstacles, sim.T, nx, ny, a.h, a.bodyS, a.bodyR, a.m) || (w.island && w.stretchAt(nx, ny, C.adultMass(base, sim.T)) !== w.stretchAt(cx, cy, C.adultMass(base, sim.T)))) continue;
          a.x = a.x0 = nx; a.y = a.y0 = ny; a.cell = w.cellAt(nx, ny); a.bank = w.bank[a.cell]; break; } }
      // (grown animals of every age up to nearly the end of their span, so the old die, and leave carcasses, from the first year on;
      // the pair between grown and three-fifths of their span)
      if (a.grow >= 1) a.born = sim.tick - Math.round(a.growSteps + rng.next() * ((pair ? 0.6 : 0.95) * a.lifeSteps - a.growSteps));
      sim.animals.push(a); made.push(a);
    }
  }
  // (round fourteen, "Species keep to their own": the starting animals' species dealt so that each species can breed)
  // (round fifteen: with "A room for each species", which species start turns with the run's number)
  const own = sim.T.ownSpecies > 0 && dealForms(sp, made, sim.T.speciesRoom > 0 ? { seed: sim.seed, k } : null);
  // (round sixteen: dealt a species, each starting animal's body is worked out again for it, at the same share of its growing or its life)
  if (own && formShares(sim.T, k, 0)) for (const a of made) refitForm(sim, a);
  // (the young of a caring kind start at the side of a grown female of their herd, as they would have been raised)
  // (round fourteen: with species keeping to their own, at the side of one of their own species)
  const mums = made.filter((a) => a.grow >= 1 && a.sex === 1 && a.careSteps > TPD);
  // (the real-time lab: a family is a few of each age, so every family has its grown females and males to breed)
  if (mums.length) for (const a of made) {
    if (a.grow >= 1 || sim.tick - a.born > mums[0].careSteps) continue;
    let best = null, bd = 1e9; for (const m of mums) { if (own && m.form !== a.form) continue; const d = Math.abs(m.x - a.x) + Math.abs(m.y - a.y) + m.dependents * 40; if (d < bd) { bd = d; best = m; } }
    if (best && bd < 400) { a.momRef = best; best.dependents++; a.x = best.x + (rng.next() - 0.5) * 30; a.y = best.y + (rng.next() - 0.5) * 30; a.cell = w.cellAt(a.x, a.y); a.bank = w.bank[a.cell]; }
  }
  return made;
}

// (round sixteen: an animal given another species after it was made: its body again for its species, no dice drawn; a young one as far
// through its growing as before, a grown one as far through its life, its reserves as full)
export function refitForm(sim, a) {
  const age = sim.tick - a.born, life0 = a.lifeSteps, e = a.energy / a.eMax;
  fitGenes(sim, a);
  a.born = a.grow < 1 ? sim.tick - Math.round(a.grow * a.growSteps) : sim.tick - Math.round(age * a.lifeSteps / life0);
  a.energy = a.eMax * Math.min(1, e); fitMass(sim, a);
}
// ---- what the page gets for each animal, STRIDE numbers ----
//   0 x  1 y  2 vx  3 vy  4 heading  5 length  6 species  7 lineage  8 skin colour  9 lightness  10 colourfulness  11 pattern
//   12 neck  13 legs  14 tail  15 head  16 doing  17 id  18 bulk  19 health  20 marks (1 young, 2 hurt, 4 sick, 8 female, 16 resting; 32, 64 a swimmer struck, biting; 128 x its time ashore; 1024 standing in the sea; 2048 lying low)  21 hunger
//   22 the tick its step began  23 the tick it ends  24 which of its kind's species it is (round eleven: species.js forms). (The real-time lab: 0 and 1 are where it stood as its step began, 2 and 3
//   its speed in metres a second, so the page draws it at 0 + 2 times the time since, smoothly, at any frame rate)
//   25 (round twelve) its depth under the sea's surface in metres as its step began (0 on land), 26 how fast that changes (m/s, down +)
// (the land's animals first, then the sea's: sea.js)
// (round twenty-nine: `low(a)`: is it lying low (behaviour.js lowNow): 2048 in the marks)
export function pack(sim, out, low = () => false) {
  const A = sim.sea ? sim.animals.concat(sim.sea.animals) : sim.animals, n = A.length;
  for (let i = 0, o = 0; i < n; i++, o += STRIDE) {
    const a = A[i], g = a.g;
    out[o + 25] = a.sea ? a.z0 : 0; out[o + 26] = a.sea ? a.vz : 0;
    out[o] = a.x0; out[o + 1] = a.y0; out[o + 2] = a.vx; out[o + 3] = a.vy; out[o + 22] = a.last; out[o + 23] = a.next; out[o + 4] = a.h; out[o + 5] = a.len; out[o + 6] = a.k; out[o + 7] = a.lin;
    out[o + 8] = g[G.hue]; out[o + 9] = g[G.light]; out[o + 10] = 0.3 + 0.6 * g[G.display] - 0.25 * g[G.camouflage]; out[o + 11] = g[G.pattern];
    out[o + 12] = Math.max(g[G.neck], g[G.reach] * 0.9); out[o + 13] = g[G.legs]; out[o + 14] = g[G.tail]; out[o + 15] = g[G.head];
    out[o + 16] = a.state; out[o + 17] = a.id; out[o + 18] = 0.5 * g[G.armour] + 0.5 * g[G.fat] * (a.energy / a.eMax); out[o + 19] = a.health;
    out[o + 20] = (a.grow < 1 ? 1 : 0) | (a.bleed > 0 || a.leg > 0 || a.jaw > 0 || a.ribs > 0 || a.wound > 0 ? 2 : 0) | (a.sick > 0 ? 4 : 0) | (a.sex ? 8 : 0) | (a.state === REST ? 16 : 0)
      // (round twelve, a swimmer: 32 struck in the last three seconds, 64 biting now, for its Hit and Bite clips)
      | (a.sea && sim.tick - a.hitAt < 6 ? 32 : 0) | (a.sea && sim.tick - a.biteAt < 3 ? 64 : 0)
      // (round thirteen: a swimmer on the sand, 128 times where it is in its time ashore (1 up the beach .. 5 back down, 6 a hatchling's
      // run); 1024 a land animal standing in the sea, drawn on the sea floor; a young fisher out of its depth swims, drawn at the top)
      | (a.shore > 0 ? 128 * a.shore : 0) | (!a.sea && (a.wade > 0 || (a.inW > 0 && sim.world.seaDepth(a.x0, a.y0) < a.ht * 0.6)) && sim.world.seaDepth(a.x0, a.y0) > 0 ? 1024 : 0)
      // (round twenty-nine: 2048 lying low from a hunter, so a page draws it down on its belly)
      | (!a.sea && low(a) ? 2048 : 0);
    out[o + 21] = 1 - a.energy / a.eMax; out[o + 24] = a.form;
  }
  return n;
}
export { WEAPONS };
