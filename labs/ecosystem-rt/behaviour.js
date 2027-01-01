// WHAT ANIMALS DO. Each animal has needs that rise over time (hunger, thirst, tiredness, the urge to mate) and fear
// when danger is near. Every few steps it looks at what its senses reach (sight by the light, hearing, smell) and what
// its memory holds, weighs its needs, and does what the most urgent one calls for; its traits tilt the weighing (a
// cautious animal flees sooner, a bold armed one stands, a herd animal runs when the herd runs).
//   plant eaters graze the cell they stand in and move to greener cells; hunters pick prey they can catch and
//   overpower by comparing speed, breath, strength and armour, stalk it, then chase; packs join in and share the kill;
//   carcasses feed whoever finds them until they rot; females choose mates partly by display, lay a clutch in a nest,
//   guard it and the young as far as their parental care goes; the young grow by what they eat; everything dies of
//   something (old age, hunger, thirst, a hunter, a fight), and the lab counts which.
// Injuries, sickness and parasites are health.js; this file only asks it what a blow did.
// THE REAL-TIME LAB (round one). The old lab moved every animal on together, a fortieth of a day a step; a step was about 1.6
// seconds of a chase but 36 minutes of the day. Here each animal moves on in steps of its own, from half a second in a chase
// to a minute asleep alone (stepLen), and every time in this file is on one of the three clocks (world.js):
//   ST(n): n of the old lab's steps of SEEN action, 1.6 real seconds each (thinking again, a show, a chase's limit, a blow);
//   DS(n): n of the old lab's steps of the DAY clock, a fortieth of a day each (wariness, a herd's lead to new ground);
//   TPD, TPY: a day, a year; everything a body does is worked out for the seconds its step lasts.
import { G } from './traits.js?v=34';
import { SPECIES, WEAPONS } from './species.js?v=39';
import { TPD, TPY, DPY, CELL, DEEP, FORD, POND, LOW, SHRUB, LAYER_CAP, FISH, dayOfYear, TICK, DAY_SECS, DAYX, secs } from './world.js?v=38';
import { makeAnimal, fitMass, fitGenes, formShares, formFamily, failOf, failOn, endTick, IDLE, WANDER, GRAZE, TO_WATER, DRINK, REST, FLEE, STALK, CHASE, FIGHT, FEED, COURT, FOLLOW, HERD, GUARD, TO_FOOD, CROSS, SEEK, RIVAL, FISHING, SHOW, BOUT, CALLING } from './animals.js?v=41';
import { inherit, distance } from './genetics.js?v=34';
import { overlap, overlapCircle, OB } from './physics.js?v=36';
import { SWIM } from './wade.js?v=34';
import { hipOf, realLen } from './real.js?v=35';
import * as PH from './physics.js?v=36';
import { MEAT } from './hunterrules.js?v=2';
import { clutchOf, massAt , waterFromFood, leafWater, browseWater, drinkRate, PLANT_KCAL } from './costs.js?v=38';
import { groundOf, GROUND_R } from './breeding.js?v=39';
import { tell, EV } from './story.js?v=34';
import { END_KILL, END_BREATH, END_AWAY, END_DRIVEN, END_BROKE, HUNGRY_TIRED, HUNGRY_NOPREY, HUNGRY_NOTWORTH, HUNGRY_CARCASS, HUNGRY_HUNTING, HUNGRY_OTHER, SRC_MOTHER, SRC_KILLS, SRC_CARCASS, SRC_OWN, YSOURCES, bandOf, CALL_GROUND, CALL_MATE, CALL_FEMALE, CALL_WARNING } from './runlog.js?v=39';

const BUCKET = 64, MAXR = 300, HERD_R = 130, LOOK_MOST = 1500;
const TURN_AT = 14;                                 // how close a threat may come before an animal that stands its ground turns on it (map units)
export const HOLD_AT = 0.3;                         // a grown male whose Territory gene is above this holds a ground (with the cost table's "A male's ground" above 0)
// (the buckets around an animal, nearest first: [dx, dy, ring] for every bucket within five)
// (out to fourteen buckets for round seven's longer reach on small land; the look stops after the fifth ring unless its reach is longer)
const RING = (() => { const r = []; for (let dy = -14; dy <= 14; dy++) for (let dx = -14; dx <= 14; dx++) r.push([dx, dy, Math.max(Math.abs(dx), Math.abs(dy)), dx * dx + dy * dy]); r.sort((p, q) => p[2] - q[2] || p[3] - q[3] || p[1] - q[1] || p[0] - q[0]); return Int8Array.from(r.flatMap((p) => [p[0], p[1], p[2]])); })();
// how fast it goes, as `pace`: up to 1 is a share of its walk (0.7 a stroll, 1 a walk); from 1 to 2 it runs, 2 being
// flat out. Running harder than EASY of the way from a walk to flat out uses up breath.
const STROLL = 0.7, WALK = 1, BRISK = 1.15, TROT = 1.3, FLAT = 2, EASY = 0.3;
const B_INSECTS = 8, B_FISH = 16, B_CARRION = 32, B_MEAT = 64, B_EGGS = 128, B_GRID = 15;
const B_PREY = B_MEAT | B_FISH;   // (round twelve, Give way: a meat eater or a fish eater; the fisher lives on fish and takes meat only by its diet range)
const MID_K = SPECIES.findIndex((s) => s.id === 'midhunter');   // (round seventeen: "Raptors wary of mid hunters")
const RAPTOR_K = SPECIES.findIndex((s) => s.id === 'raptor');   // (round twelve: "Small kinds avoid raptors")
const DUCK_K = SPECIES.findIndex((s) => s.id === 'duckbill'), FISHER_K = SPECIES.findIndex((s) => s.id === 'fisher');   // (round nineteen: "Duck-bills/Fishers wary of hunters")
// (round nineteen, "... wary of hunters": how far beyond where it is it walks each time it moves off from hunters it has noticed far off)
const WARY_STEP = 150, WARY_MIN = 120;   // (and the least distance, before the number, at which it weighs a hunter it noticed)
// (round eighteen, "Full hunters lie up": how full it must be before lying up starts to count (reserves as a share of full) and how full
// it is when it counts in full; what lying up is worth then, against the other needs (a mate seen 0.42, a carcass close by hunger + 0.2);
// the nearest a full hunter still walks to a body (m); how far round it looks for a place to lie up (cells of 20 m))
const FULL_FROM = 0.55, FULL_AT = 0.9, LIE_U = 0.3, LIE_NEAR = 30, LIE_CELLS = 3;
// (round nineteen, "Full hunters leave the body": how far round a mid hunter a raptor with "Raptors wary of mid hunters" thinks less of a body
// (m, as used in think), and the extra a full hunter walks past the distance smaller hunters give it at a body)
const WARY_R = 250, LEAVE_PAST = 20;
// (round eighteen, the small kinds: how far it goes from raptors it sees ("Small kinds get farther away", m at 1) and how close a raptor
// must be, unless it is after it or coming at it, before it lies low instead; how far it moves from where raptors killed one of its family
// ("... leave for good", m at 1) and how wide a place it then keeps out of; the most companions it keeps ("... in pairs and threes") and
// how far it moves from a crowd of its kind)
const AWAY_D = 400, AWAY_CLOSE = 25, AWAY_COMING = 60, AWAY_SLOW = 100, LEAVE_D = 800, BAD_R = 400, BAD_KEEP = 3, PAIR_N = 2, SPREAD_D = 150;
const smooth01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const QUAL = [1, 0.9, 0.8, 2, 2.5];                 // food in a kg of: low plants, shrubs, high leaves, insects, fish
const ANIMAL_FOOD = 0.8;                            // the share of meat, fish, eggs and insects a gut turns into food
const BIG_X = 20;                                   // (round four: a plant eater this many times a pack hunter's weight is a giant to it, its last choice of prey)
const LEARN = 0.25;                                 // how far one trip to a carcass moves a hunter's tally of how they pay
const WET_STARTS = 0.75;                            // the point of the year the wet season starts (its wetness rising through the middle)
export const STEP_S = 1.6;                          // (the old lab's step, in seconds of a chase)
export const ST = (n) => Math.max(1, Math.round(n * STEP_S / TICK)), DS = (n) => Math.round(n * TPD / 40);
const OLD_DAY_STEP = () => DAY_SECS / 40;           // (seconds of the run in the old lab's step of a day)
// (round nineteen: a watch-only hook for the rigs that follow hungry hunters (rigs/ecosystem-rt19): null in the lab and the batches; it reads
// what an animal weighed as it took stock and changes nothing)
let PROBE = null; export function setProbe(p) { PROBE = p; }
let carcFill = 0, carcAvoid = false, carcRaw = null, prevWhy = 0, gaPick = null;   // (round twenty-six: gaPick, prey its pack would take that it gathers them for)
// (round nineteen, "Hungry raptors hunt": whether the body it picked is one it has lately turned from, and how hungry it is, for feed)
let carcTurned = false, huntK19 = 0;
// (round nineteen: the bodies a raptor has turned from in the last half day (passed over for danger by them, or set off for and left for
// another before eating), the last TB_KEEP of them: [body, when, ...])
const TB_KEEP = 3;
function turnedFrom(a, c, tick) { const L = a.tbC; if (L === null) return false; for (let i = 0; i < L.length; i += 2) if (L[i] === c && tick - L[i + 1] < TPD / 2) return true; return false; }
function markTurned(a, c, tick) { if (a.tbC === null) a.tbC = []; const L = a.tbC; for (let i = 0; i < L.length; i += 2) if (L[i] === c) { L[i + 1] = tick; return; } L.push(c, tick); if (L.length > 2 * TB_KEEP) L.splice(0, 2); }               // (the share of its hunger the carcass it picked would fill, and whether it passed one over for danger, for feed)
const WARN_STEPS = 6;                               // (how long a show of warning lasts before one that keeps coming is struck)
// (round six: the dangers an animal saw as it looked about, as places with a zone round each: what it weighs before setting out)
const CB = new Array(6).fill(null), CS = new Float64Array(6), CE = new Float64Array(6); let preyEV = 0, preySure = 0; const CP = new Float64Array(6);   // (round five: preySure, its chance to catch it and bring it down unhurt) (round seven: the chosen prey's chance times meal, for "Sure meat first")   // (round seven: the best few prey a hunter weighed, for "Keep near the three-horns")
const DZX = new Float32Array(24), DZY = new Float32Array(24), DZR = new Float32Array(24), DZK = new Float32Array(24); let nDz = 0;
const dangerAt = (x, y) => { let z = 0; for (let i = 0; i < nDz; i++) { const d = Math.hypot(DZX[i] - x, DZY[i] - y); if (d < DZR[i]) { const v = 1 - d / DZR[i]; if (v > z) z = v; } } return z; };
const addDanger = (x, y, r, k = 1) => { if (nDz < 24) { DZX[nDz] = x; DZY[nDz] = y; DZR[nDz] = r; DZK[nDz] = k; nDz++; } };
// (round twenty, "Raptors weigh a hunter by what it is doing": the danger by a body, each zone weighed by how much of a danger its hunter is (huntWeigh);
// with the number at 0 every zone weighs 1 and this is dangerAt)
let bodyW = 0;
const dangerAtBody = (x, y) => { if (bodyW <= 0) return dangerAt(x, y); let z = 0; for (let i = 0; i < nDz; i++) { const d = Math.hypot(DZX[i] - x, DZY[i] - y); if (d < DZR[i]) { const v = (1 - d / DZR[i]) * DZK[i]; if (v > z) z = v; } } return z; };
// (ROUND TWENTY, RAPTORS WEIGH A HUNTER BY WHAT IT IS DOING. The game's maker: "If there are so many bodies everywhere, then why is it so hard for
// the raptors to scavenge? If there's not bodies everywhere, than the hunters shouldn't accidentally be resting near bodies. It doesn't make sense."
// Measured on main (rigs/ecosystem-rt20 bodies20.mjs, 12 islands, 6 years): about ten bodies lie about an island at a time, a hungry raptor knows
// of two; the big hunters it turned from were mostly within 40 m of the body, eating there or going to it a third of the time, the rest full and
// lying up, asleep or walking off their kill. Of some 1,500 times a raptor did eat at a body with such a full, settled hunter inside the distance
// it keeps, the hunter drove it off about five times and hurt it never; one eating at that body or going to it drove it off nearly every time.
// So how much of a danger a bigger hunter is, 0.1 to 1: in full while it hunts, fights, or eats at a body or goes to one; otherwise the fuller
// it is (it hunts nothing once past "Hungry enough to hunt") and the more settled (lying up or asleep, going to lie up or walking off its kill),
// the less, by the number)
// (round twenty, "Wary of the hunters that matter": for a duck-bill or fisher weighing hunters far off (prey true), one eating at a body or going to
// one is busy, not coming for it, and counts as settled)
function huntWeigh(sim, b, n, prey = false) {
  const s = b.state, atBody = (s === FEED || s === TO_FOOD) && b.food !== null && b.food.meat !== undefined;
  if (s === STALK || s === CHASE || s === FIGHT || s === SHOW || s === BOUT || s === RIVAL || (atBody && !prey)) return 1;
  const T = sim.T, full = sim.S.balance.fullRest ? smooth01((b.energy / b.eMax - FULL_FROM) / Math.max(0.05, T.huntBelow - FULL_FROM)) : 0;
  const quiet = s === REST ? 1 : b.why === WHY_TO_LIE || b.why === WHY_LEAVE_BODY || atBody ? 0.8 : 0;
  return Math.max(0.1, 1 - Math.min(1, n) * Math.max(full, 0.6 * quiet));
}
const SHK = new Float32Array(8);
// (ROUND TWENTY-ONE, MID HUNTERS KEEP FROM TYRANTS ABOUT TO HUNT. The game's maker: "find out what is killing the mid hunters and what would help".
// Watched on main (rigs/ecosystem-rt21 mdeaths21.mjs, 19 islands, years 2 to 12): of 619 mid hunters that died, 456 were killed by tyrants; the
// tyrant that killed one was nearly always about four-fifths full, just past "Hungry enough to hunt", and had been lying up or going to a body; it
// set on a mid hunter some 60 m off that had noticed it long before (median 97 m) and was resting near it, going to a body, or after a mate. A mid
// hunter kept the same 50 m from a tyrant whatever its hunger. How soon a bigger hunter will hunt, 0 to 1: in full while it hunts, fights or is at a
// body; otherwise by how near its fullness is to "Hungry enough to hunt", 0 from SOON_M above it, 1 at or below it)
const SOON_M = 0.1, MID_FAR = 2;
function soonHunt(sim, b) {
  const s = b.state;
  if (s === STALK || s === CHASE || s === FIGHT || ((s === FEED || s === TO_FOOD) && b.food !== null && b.food.meat !== undefined) || !sim.S.balance.fullRest) return 1;
  return smooth01((sim.T.huntBelow + SOON_M - b.energy / b.eMax) / SOON_M);
}
// (ROUND TWENTY-TWO, MID HUNTERS FEED AS LONG AS THEY DARE. The game's maker: "In the real world animals have a risk tolerance they will except before
// they run away. So we should slowly move that value so that the mid hunters will feed as long as they dare. But if a hungry trex is running at them
// then they better flee. The value should be affected by their genetics too, so each individual has a personality." Measured on main (round twenty-one):
// keeping clear of tyrants about to hunt cut the deaths of mid hunters resting near them by a third, but deaths at or on the way to a body did not move.
// A mid hunter at a body or going to one weighs each bigger hunter of another kind it notices, more than half grown: the RISK it brings, 0 to 1, how
// soon it will hunt (soonHunt) times how near it is (nothing from DR_FAR m, all of it inside DR_NEAR), half as much again if it is walking this way;
// against its own DARE (dareOf). The number ("Mid hunters feed as long as they dare") is how much the risk counts: the risk times it, against the dare,
// decides; it eats while that is under its dare, looks up more often near it, and leaves the body over it. One coming at it at a run that will soon
// hunt it runs from, whatever it dares. The risk is weighed at the body (how near the bigger hunter is to the body). A body is worth less to it
// from 0.6 of its dare and nothing at 0.8, where it leaves; so it does not come back to a body it left until the risk there has fallen well under
// its dare (watched: without that gap a mid hunter went to and fro every few seconds))
const DR_FAR = 160, DR_NEAR = 40, DARE_G = 5, DR_BACK = TPD / 12;   // (DR_BACK: two of the lab's hours, how long it keeps away from a body it left)
const DRB = new Array(6).fill(null), DRS = new Float32Array(6), DRC = new Uint8Array(6); let nDr = 0;
// (the risk at a place from the hunters it weighed: the most of any one; `me` the mid hunter itself, for "walking this way")
function riskAt(a, px, py) {
  let r = 0;
  for (let i = 0; i < nDr; i++) { const b = DRB[i], d = Math.hypot(b.x - px, b.y - py); if (d >= DR_FAR) continue;
    const v = DRS[i] * smooth01((DR_FAR - d) / (DR_FAR - DR_NEAR)) * (DRC[i] > 0 ? 1.5 : 1); if (v > r) r = v; }
  return r;
}
// (its dare, from its genes: 1 for one as bold and as cautious as its species is, up with boldness and down with caution, DARE_G times the difference
// (founders differ by a few hundredths, and the young drift from their parents a little each generation); the hungrier, the more it dares, as with
// every other risk hunger makes it take (tolH: none until half empty, twice as much at nine tenths))
export function dareOf(a, tolH) {
  const base = SPECIES[a.k].g, p = (a.g[G.boldness] - base[G.boldness]) - (a.g[G.caution] - base[G.caution]);
  return Math.max(0.25, 1 + DARE_G * p) * (1 + tolH);
}
// (round twenty, "Starving raptors try the young at a herd's edge": a big plant eater (grown, twenty times the raptor's weight or more) that is young,
// very old, hurt or sick; and whether the prey it picked is one)
let preyEdge = false;
function edgeTarget(sim, a, b) { return (b.eats & B_MEAT) === 0 && b.adult > a.adult * BIG_X && (b.grow < 1 || b.failing > 0 || sim.tick - b.born > 0.75 * b.lifeSteps || b.health < 0.6 || b.sick > 0); }
// (round twenty, "Duck-bills raise the alarm": how long a herd mate's alarm holds, as if it had noticed the hunter itself (about a minute))
const ALARM_T = ST(40);
// (round twenty, "Raptors seek their own": a female with no group of her own that has kept with a pack living in a ground for a quarter of a
// day is taken in: she lives in that ground from then on. A male is not taken in (as a pack male he would not breed, measured: fewer clutches);
// he keeps company. A male driven off a ground does not seek company there for two days (driveOff))
// (whom a lone one goes to: a male, raptors without a ground's male over them, or of his own ground, never into another male's ground where
// he would be fought; a female, those of her own group or any if she has none)
// (round twenty-one, "A pack takes in a lone male too" (mj): a male with no ground of his own may go to a pack that has a leader too, unless that
// ground's male drove him off lately)
function kinOk(a, b, mj = false) {
  const g2 = b.ground !== null ? b.ground : b.grp;
  if (g2 === null) return true;
  if (a.sex === 0) return g2 === a.ground || g2.male === null || g2.male === a || (mj && a.ground === null && g2 !== a.noJoinG);
  return a.grp === null || g2 === a.grp;
}
// (ROUND TWENTY-ONE, A PACK TAKES IN A LONE MALE TOO, the game's maker's choice: "a pack takes in a lone male too" ("Raptors shouldn't be alone").
// A grown male with no ground and no pack of his own is taken in as a lone female is, after keeping with the pack a quarter of a day; he is one of
// its pack males from then on (joinG), and its leader lets him be (think). He fathers no young while the leader lives (heldBack); when the leader
// dies, the strongest grown male of its pack takes the ground at once (heirOf, from die))
function joinPack(sim, a, x, y) {
  if ((a.sex === 0 && !(sim.T.maleJoin > 0)) || a.ground !== null || a.grp !== null) return;
  let gd = null; const A = sim.animals, gr = sim.grid, r = HERD_R;
  const bx0 = Math.max(0, ((x - r) / BUCKET) | 0), bx1 = Math.min(gr.gw - 1, ((x + r) / BUCKET) | 0), by0 = Math.max(0, ((y - r) / BUCKET) | 0), by1 = Math.min(gr.gh - 1, ((y + r) / BUCKET) | 0);
  for (let by = by0; by <= by1 && gd === null; by++) for (let bx = bx0; bx <= bx1 && gd === null; bx++) for (let j = gr.head[by * gr.gw + bx]; j >= 0; j = gr.next[j]) {
    const b = A[j]; if (b === undefined || b === a || !b.alive || b.lin !== a.lin || (sim.T.ownSpecies > 0 && b.form !== a.form) || b.grow < 1 || Math.hypot(b.x - x, b.y - y) > r) continue;   // (round twenty-one: a species only with "Species keep to their own" on, as everywhere else)
    const g2 = b.ground !== null ? b.ground : b.grp; if (g2 !== null && g2 !== a.noJoinG) { gd = g2; break; } }
  if (gd === null) { a.withG = null; if (sim.T.packTwo > 0) pairUp(sim, a, x, y); return; }
  if (a.withG !== gd) { a.withG = gd; a.withT = sim.tick; return; }
  if (sim.tick - a.withT < TPD / 4) return;
  a.grp = gd; a.homeX = gd.x; a.homeY = gd.y; a.withG = null; sim.tally[a.k].joined++;
  if (a.sex === 0) { a.joinG = gd; a.landless = false; sim.tally[a.k].joinedM++; }
  else if (sim.T.femaleLead > 0) packLead(sim, gd);   // (round twenty-four: a bigger female taken in leads from now)
}
// (ROUND TWENTY-TWO, TWO LONE RAPTORS MAKE A PACK, the game's maker: "I think a lone raptor should try to group up too. They are supposed to be pack hunters." A grown raptor with no ground and
// no pack that has kept with another such of its species for a quarter of a day makes a pack with it: a male leads it and holds the ground where they
// are (the stronger of two males; the other is taken in); two females make a pack with no male, which a male may come to and take. Not inside
// another male's ground, where the lone one is fought or taken in as before)
function pairUp(sim, a, x, y) {
  const A = sim.animals, gr = sim.grid, r = HERD_R, own = sim.T.ownSpecies > 0; let o = null;
  const bx0 = Math.max(0, ((x - r) / BUCKET) | 0), bx1 = Math.min(gr.gw - 1, ((x + r) / BUCKET) | 0), by0 = Math.max(0, ((y - r) / BUCKET) | 0), by1 = Math.min(gr.gh - 1, ((y + r) / BUCKET) | 0);
  for (let by = by0; by <= by1 && o === null; by++) for (let bx = bx0; bx <= bx1 && o === null; bx++) for (let j = gr.head[by * gr.gw + bx]; j >= 0; j = gr.next[j]) {
    const b = A[j]; if (b === undefined || b === a || !b.alive || b.lin !== a.lin || (own && b.form !== a.form) || b.grow < 1 || b.ground !== null || b.grp !== null || Math.hypot(b.x - x, b.y - y) > r) continue;
    if (b.sex === 0 && a.sex === 0 && !(sim.T.maleJoin > 0)) continue;
    o = b; break; }
  if (o === null) { a.guB = null; return; }
  if (a.guB !== o) { a.guB = o; a.guT = sim.tick; return; }
  if (sim.tick - a.guT < TPD / 4) return;
  const gx = (a.x + o.x) / 2, gy = (a.y + o.y) / 2;
  for (const g2 of sim.grounds) if (g2.lin === a.lin && (!own || g2.form === a.form) && g2.male !== null && g2.male.alive && Math.hypot(gx - g2.x, gy - g2.y) < g2.r) { a.guB = null; return; }
  const lead = a.sex === 0 && o.sex === 0 ? (a.health * a.strike >= o.health * o.strike ? a : o) : a.sex === 0 ? a : o.sex === 0 ? o : null;
  const gd = { male: lead, x: gx, y: gy, r: sim.T.groundSize * (lead !== null ? lead.g[G.territory] : 0.5), lin: a.lin, k: a.k, form: a.form, since: sim.tick, females: 0, young: 0, males: 0 };
  sim.grounds.push(gd);
  for (const b of [a, o]) { b.guB = null; b.withG = null; b.homeX = gx; b.homeY = gy; b.landless = false;
    if (b === lead) { b.ground = gd; b.grp = null; tell(sim, b, EV.GROUND); } else { b.grp = gd; if (b.sex === 0) b.joinG = gd; } }
  sim.tally[a.k].pairUp++;
  if (sim.T.femaleLead > 0) packLead(sim, gd);   // (round twenty-four: the bigger female of the two, or the female, leads it; two males: none, its male as before)
}
export const CAUSES = ['old age', 'hunger', 'thirst', 'a hunter', 'a fight', 'sickness', 'an infected wound', 'bleeding', 'the lab\'s hand'];
export const OLD = 0, HUNGER = 1, THIRST = 2, CAUGHT = 3, FOUGHT = 4, SICKNESS = 5, INFECTED = 6, BLED = 7, REMOVED = 8;
// why it is doing what it is doing (shown on its card)
export const WHY = ['nothing is pressing', 'hunger is its strongest need', 'thirst is its strongest need', 'it is tired', 'it sees poorly at this hour, so it sleeps', 'it is too hot to keep going',
  'a hunter is close', 'the herd is running', 'it is bold and armed, so it stands its ground', 'it is defending its young', 'it picked prey it can catch and overpower', 'its pack is hunting',
  'it smells a carcass', 'it is fed and ready to breed', 'it is young and stays by its mother', 'it has strayed from the herd', 'it has a nest to guard', 'the feeding here is thin',
  'it is setting out to find ground of its own', 'a rival is on its ground', 'it was driven off', 'it is standing by a herd mate under attack', 'it has eaten its fill', 'it remembers water this way',
  'it remembers better feeding this way', 'it smells a nest to raid', 'it is out of breath', 'it lost its prey', 'it is hungry and looking for prey', 'it is following the scent of a herd', 'it is taking food back to its young', 'it is following a herd mate to new ground',
  'it stays with its family group', 'it keeps with its partner', 'it is sizing up a rival', 'it is fighting a rival', 'it is challenging the male a female is going to',
  'it heard a male calling', 'it heard a call and goes to see', 'it is calling to hold its ground and draw females', 'it is calling to draw females', 'it is challenging a male for his ground',
  'a bigger hunter drove it off a carcass', 'it is helping its mother hunt', 'hunger drives it to hunt rather than go to a carcass that would not fill it', 'its trips to carcasses have paid badly lately, so it hunts rather than go to one',
  'there is danger by the carcass it would have gone to, so it goes elsewhere', 'there is danger at the nearest water, so it drinks elsewhere', 'there is danger at the water, so it waits for it to go',
  'it makes a show to warn it off', 'its pack has chosen to take down a big hunter that is on its own', 'it joins its pack in taking down a big hunter', 'it keeps clear of a danger that is not after it',
  'it is ready to breed and heads for its kind\'s breeding ground', 'it is carrying eggs and heads for the breeding ground to lay them', 'it is fed and heads for its kind\'s breeding ground to find a mate',
  'it is ready to breed and waits at the breeding ground for a male', 'it waits at the breeding ground for a female',
  'it remembers seeing prey this way', 'it remembers prey by the water this way', 'it ranges to ground it has not searched lately',
  'it goes to lie in wait where the plant eaters come to drink', 'it waits in ambush by the water', 'it hunts by night, so it sleeps by day',
  'it hunts by night, when the plant eaters sleep', 'the herd moves off after a kill', 'it keeps near the three-horns, who stand and fight',
  'it moves to feeding away from where it saw hunters', 'hunters have been about, so it keeps close to the herd', 'it drifts toward the breeding ground as it feeds and wanders',
  'it is young and runs to its mother', 'it puts itself between the hunter and its young', 'it heads for a water hole it has not been to lately',
  'it heads for ground where the herds have been', 'it circles to the prey\'s side while a pack mate comes on in front', 'it goes for the sure meat of a carcass rather than a chancy hunt', 'it is young and runs to the middle of the herd',
  'it heads for where it was born to find a mate', 'it heads for where it remembers seeing the most mates',
  'it stands at its young one\'s side and faces the hunter', 'it keeps behind its mother, who faces the hunter',
  'it sizes up the hunter, sees no chance, and runs to live and breed again', 'it stands with a mother of its herd against the hunter',
  'it heard a female of its kind calling, ready to breed, and goes to her', 'she is ready to breed with no male in reach, and calls for one',
  'it runs for cover from a hunter', 'it lies low in cover while a hunter is near',
  // (round twelve, the sea's swimmers: sea.js WHY_BREATHE, WHY_LAY_EDGE)
  'it needs air, so it swims up to breathe', 'she carries eggs and swims to the sea\'s edge by a beach to lay them',
  // (round thirteen, sea.js WHY_UP_BEACH .. WHY_LUNGE: the turtle on the beach, her hatchlings, the fisher wading, the sea hunters at the shore)
  'she crawls up the beach to dig her nest above the waves', 'she digs her nest in the sand with her back flippers', 'she lays her eggs in the nest she has dug',
  'she covers her nest with sand', 'she crawls back down the beach to the sea', 'it has just hatched and runs down the sand to the sea',
  'hunger is its strongest need, and it wades into the shallow sea to fish', 'a hunter in the sea bit it, so it runs out of the water',
  'it goes for an animal standing in the shallows',
  // (round eighteen, "Full hunters lie up": WHY_LIE_UP, WHY_TO_LIE)
  'it has eaten well and lies up', 'it has eaten well and goes to lie up by its own, in shade, by water or by its kill',
  // (round eighteen, the small kinds: WHY_SLIP_AWAY, WHY_LEAVE, WHY_SPREAD)
  'it saw raptors and slips away to ground well away from them', 'raptors killed one of its family near here, so it leaves for good',
  'it keeps to its pair and moves away from a crowd of its kind',
  // (round nineteen: WHY_LEAVE_BODY)
  'it has eaten its fill and walks off from the body, leaving it to others',
  'it has noticed hunters far off and moves away from them while there is still room',
  // (round twenty: WHY_JOIN, WHY_EDGE)
  'it is alone and goes to find others of its kind', 'it is starving and tries a young or weak one at the edge of a herd',
  // (round twenty-one: WHY_HERD_GO)
  'it is starving and walks to where it last saw a herd with a young or weak one',
  // (round twenty-two: WHY_DARE_LEAVE, WHY_DARE_STAY, WHY_HERD_FOLLOW, WHY_GROUP_UP)
  'a bigger hunter that will soon hunt is nearer the meat than it dares, so it leaves the body', 'it dares to eat with a bigger hunter near',
  'the herd it walked to has moved on, and it follows it', 'it is apart from its pack and goes back to it',
  // (round twenty-three: WHY_PACK_FIRST)
  'it is starving and goes back to its pack before it hunts',
  // (round twenty-five: WHY_PACK_WATER, WHY_PACK_BODY, WHY_PACK_WAIT, WHY_PACK_DRINK)
  'it goes to water with its pack', 'it goes with its pack to a body', 'it waits by a pack mate that is eating', 'it waits by a pack mate that is drinking',
  // (round twenty-six: WHY_FLED_BACK .. WHY_CATCH)
  'it ran from a bigger hunter and goes straight back to its pack', 'it stands with its pack and makes a show at a bigger hunter, to drive it off the body',
  'a pack of raptors made a show at it, and it gives way and leaves the body to them', 'a pack of raptors made a show at it, and it turns on them',
  'it has grown up and sets out with a brother or sister for ground of its own', 'it keeps with the brother or sister it left home with',
  'it has seen prey too big for it alone and calls its pack to gather before the hunt', 'a pack mate called it to gather for a hunt',
  'it goes round to the far side of the herd and runs at it, so the herd runs toward its pack', 'it waits for the herd to run and goes for the one that falls behind',
  // (round twenty-seven: WHY_WADE_IN .. WHY_COME_OUT)
  'a hunter is after it: it runs for the water and wades in, deeper than that hunter follows', 'it stays in water too deep for the hunter that was after it, until that hunter has gone',
  'it is young and has strayed from the water: it goes back to where it can wade in from a hunter', 'the young fisher it was after is in water too deep for it: it stops and gives it up',
  'the hunter has gone: it comes out of the water',
  // (Mathozoic Island, slice 5, an animal someone feeds: tame.js)
  'someone holds out food to it', 'it is eating what someone gave it', 'someone ran at it', 'it goes along with someone it trusts', 'it stays where it was asked to'];
export const WHY_LIE_UP = 98, WHY_TO_LIE = 99, WHY_SLIP_AWAY = 100, WHY_LEAVE = 101, WHY_SPREAD = 102;   // (round eighteen)
export const WHY_LEAVE_BODY = 103, WHY_WARY = 104;   // (round nineteen)
export const WHY_JOIN = 105, WHY_EDGE = 106;   // (round twenty)
export const WHY_HERD_GO = 107;   // (round twenty-one)
export const WHY_DARE_LEAVE = 108, WHY_DARE_STAY = 109, WHY_HERD_FOLLOW = 110, WHY_GROUP_UP = 111;   // (round twenty-two)
export const WHY_PACK_FIRST = 112;   // (round twenty-three)
export const WHY_PACK_WATER = 113, WHY_PACK_BODY = 114, WHY_PACK_WAIT = 115, WHY_PACK_DRINK = 116;   // (round twenty-five)
export const WHY_FLED_BACK = 117, WHY_PACK_SHOW = 118, WHY_GAVE_PACK = 119, WHY_TURN_PACK = 120, WHY_LEAVE_TWO = 121, WHY_WITH_SIB = 122, WHY_GATHER = 123, WHY_GATHER_JOIN = 124, WHY_DRIVE = 125, WHY_CATCH = 126;   // (round twenty-six)
// (round twenty-eight: what a raptor pack and the hunter it faces are doing, with how many raptors there are, for a card's `pack` (engine.js cardOf); else null)
export const packWords = (c) => { const p = c.pack; return !p || !p.n ? null : c.why === WHY_PACK_SHOW ? 'making a show, a pack of ' + p.n : c.why === WHY_GAVE_PACK ? 'giving way to a pack of ' + p.n : c.why === WHY_TURN_PACK || p.held ? 'holding its kill against ' + p.n : null; };
export const WHY_HELD_OUT = 132, WHY_FED = 133, WHY_STARTLED = 134, WHY_WITH_YOU = 135, WHY_STAYS = 136;   // (tame.js)
export const WHY_WADE_IN = 127, WHY_IN_WATER = 128, WHY_BY_WATER = 129, WHY_TOO_DEEP = 130, WHY_COME_OUT = 131;   // (round twenty-seven)
export const WHY_TO_COVER = 85, WHY_LIE_LOW = 86;   // (round ten)
export const WHY_TO_FEMALE = 83, WHY_CALL_FEMALE = 84;
export const WHY_TO_GROUND = 53, WHY_LAY_GROUND = 54, WHY_MALE_GROUND = 55, WHY_AT_GROUND_F = 56, WHY_AT_GROUND_M = 57;
export const WHY_TO_BORN = 77, WHY_TO_MATES = 78, WHY_STAND = 79, WHY_BEHIND = 80, WHY_NO_CHANCE = 81, WHY_STAND_WITH = 82;
export const WHY_TO_MOTHER = 70, WHY_BETWEEN = 71, WHY_TO_WATERHOLE = 72, WHY_TO_HERDGROUND = 73, WHY_FLANK = 74, WHY_SURE_MEAT = 75, WHY_TO_HERD = 76;
export const WHY_MEM_PREY = 58, WHY_MEM_WATER = 59, WHY_RANGE = 60, WHY_AMBUSH_GO = 61, WHY_AMBUSH = 62, WHY_DAY_SLEEP = 63, WHY_NIGHT_PROWL = 64, WHY_MOVE_OFF = 65, WHY_MINGLE = 66, WHY_WANDER_AWAY = 67, WHY_BUNCH = 68, WHY_DRIFT = 69;
export const WHY_AVOID_CARC = 46, WHY_OTHER_WATER = 47, WHY_WAIT_WATER = 48, WHY_WARN = 49, WHY_TAKEDOWN = 50, WHY_TD_JOIN = 51, WHY_KEEP_CLEAR = 52;

export function makeGrid(sim) {
  const w = sim.world, gw = Math.ceil(w.width / BUCKET), gh = Math.ceil(w.height / BUCKET);
  sim.grid = { gw, gh, head: new Int32Array(gw * gh).fill(-1), next: new Int32Array(2048), cHead: new Int32Array(gw * gh).fill(-1), cNext: new Int32Array(512), nHead: new Int32Array(gw * gh).fill(-1), nNext: new Int32Array(512) };
}
function file(list, head, next, gw) {
  head.fill(-1);
  for (let i = 0; i < list.length; i++) { const o = list[i], b = ((o.y / BUCKET) | 0) * gw + ((o.x / BUCKET) | 0); next[i] = head[b]; head[b] = i; }
}
function rebuild(sim) {
  const gr = sim.grid;
  if (gr.next.length < sim.animals.length) gr.next = new Int32Array(sim.animals.length * 2);
  if (gr.cNext.length < sim.carcasses.length) gr.cNext = new Int32Array(sim.carcasses.length * 2);
  if (gr.nNext.length < sim.nests.length) gr.nNext = new Int32Array(sim.nests.length * 2);
  file(sim.animals, gr.head, gr.next, gr.gw); file(sim.carcasses, gr.cHead, gr.cNext, gr.gw); file(sim.nests, gr.nHead, gr.nNext, gr.gw);
}
// (the rates that come straight from the cost table, worked out once and again whenever the table changes)
export function rates(sim) {
  const T = sim.T;
  // (DAY clock: tiredness, starving, thirst and rot, a second of the run)
  sim.restDown = 1 / (DAY_SECS * T.sleepShare); sim.tireUp = 1 / (DAY_SECS * (1 - T.sleepShare)); sim.drinkSec = drinkRate(T);
  // (the real-time lab: a plant eater's own share of rest, "Sleep (plant eaters)": real big grazers sleep 2 to 4 hours and eat 16)
  const sp = T.sleepPlant > 0 ? T.sleepPlant : T.sleepShare; sim.restDownP = 1 / (DAY_SECS * sp); sim.tireUpP = 1 / (DAY_SECS * (1 - sp));
  // (round seven, "A longer reach on small land": a hunter's senses and roaming stretch by this, at full scale 1)
  sim.reachK = T.reachSmall > 0 && sim.world.scale < 1 ? Math.pow(1 / sim.world.scale, 0.5 * T.reachSmall) : 1;
  // (round seven, "Smarter hunters on the full-size land too": at 0 the smarter-hunter rules work only on land smaller than the full size)
  sim.smart = T.smartFull > 0 || sim.world.scale < 0.999;
  sim.starveSec = 1 / (T.starveDays * DAY_SECS); sim.thirstSec = 1 / (T.thirstDays * DAY_SECS);
  // (what is left of a carcass after a day, and after a tenth of a day, when the carcasses are looked at)
  sim.rotDay = Math.pow(1 - 1 / (T.rotDays * 40), 40); sim.rot10 = Math.pow(sim.rotDay, 0.1);
}

// ---------------------------------------------------------------- the animals whose step it is ----
// THE STEP SCHEDULER (the real-time lab). The clock counts half-seconds; each animal moves on only on the ticks its own step
// ends on, in a fixed order (the order of the list), so the same seed gives the same run at any speed, watched or not. In a
// step it catches up on what the time since its last step did to its body (live), looks about and chooses when its thinking
// is due (think), picks how long its next step may safely be (stepLen), and does it for that long (act): walking along, grazing,
// drinking, a blow. Something can wake it at once (wake): a blow, a call it hears, a hunter starting a chase on it.
export function stepAnimals(sim) {
  const A = sim.animals, n = A.length, tick = sim.tick;
  let due = false; for (let i = 0; i < n; i++) if (A[i].next <= tick) { due = true; break; }
  if (due) {
    rebuild(sim);
    // (water from food: how much of an animal's water need each food covers today; the plants by the season)
    if (sim.S.balance.wetFood) { const T = sim.T, wn = sim.world.wetNow; WET[0] = waterFromFood(leafWater(wn, T), T); WET[1] = WET[2] = waterFromFood(browseWater(wn, T), T); WET[3] = WET[4] = wetMeat = waterFromFood(T.meatWater, T); }
    else { WET[0] = WET[1] = WET[2] = WET[3] = WET[4] = wetMeat = 0; }
    for (let i = 0; i < n; i++) { const a = A[i]; if (a.alive && a.next <= tick) stepOne(sim, a); }
  }
  if (tick % Math.round(TPD / 10) === 0) { stepCarcasses(sim); stepNests(sim); }
  let k = 0, nd = 1e15; for (let i = 0; i < A.length; i++) { const a = A[i]; if (a.alive) { A[k++] = a; if (a.next < nd) nd = a.next; } } A.length = k;
  sim.nextDue = nd;
}
// (Mathozoic Island, slice 5: AN ANIMAL SOMEONE FEEDS, tame.js: what it does about people, after its own thinking; a.tm is null for every animal nobody ever fed, and then none of it is asked)
const OURS = secs(MEAT.shy); let folkMind = null, folkAct = null, folkRound = null; export function hookFolk(h) { folkMind = h.mind; folkAct = h.act; folkRound = h.round; }
// (and ANIMALS THAT MIND PEOPLE, people.js: how a hunter, or a plant eater with young, takes someone; sim.minds is null till a page has said how scary the game is, and then none of it is asked)
// (WHAT SMELLS OF MEAT AND IS NO BODY: a rack it dries on, a bait. A page tells of it (people.js `smell`); kept by itself, for it neither rots nor is drawn as a body. With none a run is the same run. Not for one that flies, nor for a tame one)
const smelt = (sim, a) => (sim.lures === null || sim.lures.length === 0 || a.flies || (a.tm !== null && a.tm.tame) ? sim.carcasses : sim.carcasses.concat(sim.lures));
let mindOf = null, mindAct = null, mindNear = null; export function hookMinds(h) { mindOf = h.mind; mindAct = h.act; mindNear = h.near; }          // (near: somebody is so near that it goes by short steps: a long one is taken without looking)
function stepOne(sim, a) {
  const tick = sim.tick, el = (tick - a.last) * TICK;
  if (el > 0) { live(sim, a, el); if (a.alive && a.grow < 1) growOn(sim, a, el); }
  if (!a.alive) return;
  if (tick >= a.thinkAt) { think(sim, a); a.thought = tick; }
  if (!a.alive) return;
  const folk = a.tm !== null && folkMind(sim, a);
  const minds = sim.minds !== null && !folk && mindOf(sim, a);
  const L = folk || minds || (sim.minds !== null && mindNear(sim, a)) ? 1 : stepLen(sim, a), next = (Math.floor(tick / L) + 1) * L, dt = (next - tick) * TICK;
  a.x0 = a.x; a.y0 = a.y; a.last = tick; a.next = next;
  SHORT = 0; if (minds) mindAct(sim, a, dt); else if (folk && a.tm.on) folkAct(sim, a, dt); else act(sim, a, dt);
  if (!a.alive) return;
  // (round three: a step that ended where it slid along a trunk ends that soon: the next step goes on from there, so a body among
  // trees walks at its pace, round the trunks, and is drawn along each straight piece)
  let dd = dt; if (SHORT > 0) { const nt = Math.max(1, Math.ceil(SHORT / TICK - 1e-9)); if (tick + nt < a.next) { a.next = tick + nt; dd = nt * TICK; } SHORT = 0; }
  if (a.v < 0.01 && bodiesOn(sim, a)) settle(sim, a);
  // (its speed over the step, in metres a second, for the page to draw it moving and for what the step burns)
  a.vx = (a.x - a.x0) / dd; a.vy = (a.y - a.y0) / dd; a.v = Math.hypot(a.vx, a.vy);
  if (a.gravid > 0 && tick >= a.gravid && a.grow >= 1) layNest(sim, a);
  if (tick >= a.dayAt) { a.dayAt += TPD; daily(sim, a); if (!a.alive) return; }
  if (tick >= a.lifeAt) { a.lifeAt += Math.round(TPY / 20); lifeHealth(sim, a);
    // (round five: in its failing days its body is worked out again five times a day, not once, so it fails smoothly, and it dies
    // of old age at the first of these looks after its time runs out, not up to a day later)
    // (round six: with "No death of old age" it lives on at its weakest, its body still worked out as it ages and its reserves change)
    if (failOn(sim.T) && a.alive && a.grow >= 1) { const f = failOf(sim, a); if (f >= 1 && !(sim.T.oldNever > 0)) { die(sim, a, OLD); return; } if (f > 0) fitMass(sim, a); } }
}
// (GROWING UP, a little at every step, for the seconds since its last: paid for in food ("Food to build a kg of body"), and it
// stops while it is going hungry; its body is worked out again each hundredth of its growing)
function growOn(sim, a, el) {
  const T = sim.T, e = a.energy / a.eMax, fed = e < 0.45 ? 0 : e > 0.7 ? 1 : (e - 0.45) / 0.25; if (fed <= 0) return;
  const g0 = a.grow, g1 = Math.min(1, g0 + el / (a.growSteps * TICK) * fed);
  a.energy -= (massAt(a.hatch, a.adult, g1) - massAt(a.hatch, a.adult, g0)) * T.growFood; if (a.energy < 0) a.energy = 0;
  a.grow = g1; a.growK += g1 - g0;
  // (its reserves grow with it, as a share of what it can carry: the growth the young do not pay for comes free, reserves and all)
  if (a.growK >= 0.01 || g1 >= 1) { a.growK = 0; const share = a.energy / a.eMax; fitMass(sim, a); a.energy = share * a.eMax; }
  if (g1 >= 1) grownUp(sim, a);
}
// WOKEN IN THE DARK (round two). The game's maker: they sleep the dark hours through, "unless they are attacked in the night". A
// hunter breaking from its stalk into a charge at it, or a blow, rouses a sleeper at once: it wakes with its senses full and the
// hunter counted as seen, so it runs, stands with its young or fights back as it would by day. The commotion rouses its herd mates
// within ROUSE_R of it and its mother within 150 m too. (A stalk alone, slow and quiet, wakes nobody.)
export const ROUSE_R = 60;
function rouse(sim, b, h) {
  const tick = sim.tick, gr = sim.grid, A = sim.animals;
  const one = (q) => { if (!q.alive || (tick - q.rouseT < 4 && q.rouser === h)) return; q.rouseT = tick; q.rouser = h; if (q.state === REST) { q.thinkAt = tick; sim.tally[q.k].roused++; } wake(sim, q); };
  one(b);
  const m = b.momRef !== null ? b.momRef : b.mother; if (m && m.alive && Math.hypot(m.x - b.x, m.y - b.y) < 150) one(m);
  const bx0 = Math.max(0, ((b.x - ROUSE_R) / BUCKET) | 0), bx1 = Math.min(gr.gw - 1, ((b.x + ROUSE_R) / BUCKET) | 0), by0 = Math.max(0, ((b.y - ROUSE_R) / BUCKET) | 0), by1 = Math.min(gr.gh - 1, ((b.y + ROUSE_R) / BUCKET) | 0);
  for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (let j = gr.head[by * gr.gw + bx]; j >= 0; j = gr.next[j]) { const q = A[j]; if (q !== undefined && q !== b && q.lin === b.lin && Math.abs(q.x - b.x) + Math.abs(q.y - b.y) < ROUSE_R * 1.4) one(q); }
}
// (WAKE IT AT ONCE: it was part way through a long step; it is where it would be by now, and steps at the next half-second)
export function wake(sim, b) {
  const t = sim.tick + 1; if (!b.alive || b.next <= t) return;
  const f = (t - b.last) * TICK; b.x = b.x0 + b.vx * f; b.y = b.y0 + b.vy * f;
  const w = sim.world; b.cell = w.cellAt(b.x, b.y); b.bank = w.bank[b.cell];
  b.next = t; if (sim.nextDue > t) sim.nextDue = t;
}
// HOW LONG ITS NEXT STEP MAY BE (the plan's section 6): half a second in a chase, a fight, a show or fleeing; a few seconds
// walking; longer grazing; longest asleep alone. Never past where it is going, and never so long that something that could
// notice it, or that it could notice, could close the gap from the edge of the senses before the step ends (both top speeds).
// A whole number of ticks, a power of two (0.5 s to 64 s), so animals on the same step move together.
export const LOOK_EDGE = 300;   // (the farthest any animal looks: MAXR)
function stepLen(sim, a) {
  if (sim.forceL) return sim.forceL;   // (the tests and the tracer: every step forced to one length, to check long steps miss nothing)
  const st = a.state, w = a.why;
  if (st === CHASE || st === STALK || st === FLEE || st === FIGHT || st === SHOW || st === BOUT || st === RIVAL || st === CALLING) return 1;
  let s;
  if (st === HERD && (w === WHY_STAND || w === WHY_BEHIND || w === WHY_STAND_WITH || w === WHY_TO_MOTHER || w === WHY_BETWEEN || w === WHY_TO_HERD)) return 1;
  if (st === COURT || st === FOLLOW) s = 2;
  else if (st === DRINK) s = 4;
  else if (st === GRAZE || st === FISHING || st === FEED) s = 16;
  else if (st === REST) s = a.compN > 0 ? 32 : 64;
  else if (st === IDLE) s = a.why === WHY_AMBUSH ? 4 : 16;
  else s = 8;   // (walking somewhere)
  // (not past where it is going)
  if (st === TO_WATER || st === WANDER || st === HERD || st === GUARD || st === SEEK || st === CROSS || st === TO_FOOD) {
    const d = Math.hypot(a.tx - a.x, a.ty - a.y), v = speedFor(sim, a, a.pace); if (v > 0.05) s = Math.min(s, Math.max(0.5, d / v));
  }
  // (no meeting it could miss: the nearest animal of another kind, from the edge of the senses, at both top speeds)
  // (round twenty-seven: a step already under a second is one tick whatever is near, and one within the edge settles it: the rest need no looking at)
  if (s < 2 * TICK) return 1;
  const A = sim.animals, lin = a.lin, x = a.x, y = a.y, edge = LOOK_EDGE * sim.reachK, close = edge * edge * 0.999999; let nd = 1e9, nb = null;
  for (let i = 0; i < A.length; i++) { const b = A[i]; if (b.lin === lin || !b.alive) continue; const dx = b.x - x, dy = b.y - y, d2 = dx * dx + dy * dy; if (d2 < nd) { nd = d2; nb = b; if (d2 < close) break; } }
  if (nb !== null) { const gap = Math.sqrt(nd) - edge; s = Math.min(s, gap <= 0 ? 2 : Math.max(0.5, gap / (a.vtop + nb.vtop))); }
  let L = 1; const most = Math.min(128, s / TICK); while (L * 2 <= most) L *= 2;
  return L;
}
// (how fast it goes at a pace, in metres a second, before the ground slows it)
// (round eleven: a flyer going farther than SOAR_D (15 m) at less than a flat-out pace goes by air, at SOAR of the way from its walk to
// its top speed, soaring: no harder a metre than walking, and never out of breath (a Pteranodon's wings carried it far for little))
const SOAR_D = 15, SOAR = 0.5;
export function speedFor(sim, a, pace) { if (a.soar && pace < FLAT) return Math.max(a.walk * Math.min(1, pace), a.walk + (a.vtop - a.walk) * SOAR) * a.slow * a.sl; if (pace > 1 + EASY && a.wind <= 0.02) pace = 1 + EASY; return (pace <= 1 ? a.walk * pace : a.walk + ((a.runK !== 1 && pace <= 1 + EASY ? a.vtop / a.runK : a.vtop) - a.walk) * (pace - 1)) * a.slow * a.sl; }   // (round seventeen: a kind given a faster flat-out run trots as before: the first try made its every trip faster and hungrier)

// ---- its needs rise, its body burns: everything the `dt` seconds since its last step did ----
function live(sim, a, dt) {
  const T = sim.T, hot = sim.heat > 0 ? sim.heat : 0;
  let burn = a.restSec;
  if (sim.heat < 0) burn -= a.coldK * sim.heat;
  if (a.v > 0.01) {
    const e = a.v <= a.walk || a.soar ? 0 : Math.min(a.mi?.ph === 'lunge' || (a.tm !== null && a.tm.run) ? 1 : Infinity, (a.v - a.walk) / (a.vtop - a.walk)); /* (a spring at a person is its dash, whatever its own legs: people.js walk; and so is a tame one's run beside you: tame.js) */ { const mv = a.moveK * a.v * (1 + T.sprintExtra * e * e) * (a.climb > 0 ? 1 + 3 * Math.sin(a.climb * Math.PI / 180) : 1); burn += mv; a.walkE += mv * dt; } a.odo += a.v * dt; if (a.trip !== null) a.tripD += a.v * dt;
    // running uses up breath (SEEN clock), faster in the heat for a body that holds heat in
    if (e > EASY && !(a.tm !== null && a.tm.run && a.tm.on)) { const x = (e - EASY) / (1 - EASY); a.wind -= x * x / (a.windSecs * a.windK) * (1 + hot * a.heat) * dt; if (a.wind < 0) a.wind = 0; }
    else if (a.wind < 1) a.wind += 0.0125 * dt;
    a.water -= a.wSec * (1 + 0.6 * hot + 0.5 * e) * dt; a.tired += ((a.eats & B_MEAT) !== 0 ? sim.tireUp : sim.tireUpP) * (1 + 0.5 * e) * dt;
  } else {
    if (a.wind < 1) a.wind += 0.031 * dt;
    a.water -= a.wSec * (1 + 0.6 * hot) * dt;
    const meat = (a.eats & B_MEAT) !== 0;
    if (a.state === REST) { a.tired -= (meat ? sim.restDown : sim.restDownP) * dt; if (a.tired < 0) a.tired = 0; } else a.tired += (meat ? sim.tireUp : sim.tireUpP) * dt;
  }
  if (a.wind > 1) a.wind = 1; if (a.tired > 1.3) a.tired = 1.3;
  // it leaves its scent where it is: a hunter's on the hunters' trail, any other's on the plant eaters'; a bleeding,
  // infected or sick animal smells stronger (DAY clock: as much in a fortieth of a day as the old lab's step left)
  { const w = sim.world, g = (a.eats & B_MEAT) !== 0 ? w.scentHunt : w.scentPrey, k = a.scentK * (1 + (a.bleed > 0 || a.wound > 0 ? T.scentHurt : 0) + (a.sick > 0 ? T.scentHurt * 0.5 : 0)); if (g[a.cell] < 40) g[a.cell] += k * dt / OLD_DAY_STEP(); }
  a.energy -= burn * dt;
  if (a.energy <= 0) { a.energy = 0; if (a.tm === null || !a.tm.tame) a.health -= sim.starveSec * dt; if (a.health <= 0) { die(sim, a, HUNGER); return; } }
  if (a.water <= 0) { a.water = 0; if (a.tm === null || !a.tm.tame) a.health -= sim.thirstSec * dt; if (a.health <= 0) { die(sim, a, THIRST); return; } }
  // (bleeding: a share of its health a day, twice as fast while it runs)
  if (a.bleed > 0) { a.health -= a.bleed * dt / DAY_SECS * (a.v > a.walk * 1.2 ? 2 : 1); if (a.health <= 0) die(sim, a, BLED); }
}

// (the share of its water need each food covers: low plants, shrubs, high leaves, insects, fish; and meat and eggs)
const WET = new Float32Array(5); let wetMeat = 0;

// ---- what it gets from the food in a cell: the best of the plants and insects there that it can reach and digest ----
let bestLayer = 0;
function foodAt(sim, a, c) {
  const w = sim.world, half = sim.T.halfFood * w.plantScale, eff = a.eff; let best = 0; bestLayer = -1;
  for (let l = 0; l < 4; l++) {
    const e = eff[l] * (l === 1 ? a.hShrub : l === 2 ? a.hHigh : l === 3 ? a.smallK : 1); if (e < 0.05) continue;
    const amt = w.amt[l][c], v = e * QUAL[l] * amt / (amt + (l === 3 ? half * 0.15 : half));
    if (v > best) { best = v; bestLayer = l; }
  }
  return best;
}
// (MOUTHFULS COUNT THE DAY'S MULTIPLE: it bites at its real rate for the seconds of its step, and each mouthful counts as many
// times as the day clock runs faster than real, so a grazer still eats for most of its day)
function eatHere(sim, a, dt) {
  const w = sim.world, T = sim.T, c = a.fc, v = foodAt(sim, a, c), l = bestLayer;
  if (l < 0) return 0;
  const amt = w.amt[l][c]; let kg = a.bite * dt / 60 * DAYX * a.attn * a.eatK * (sim.tick < a.wary ? 1 - T.waryTime : 1) * amt / (amt + (l === 3 ? T.halfFood * 0.15 : T.halfFood) * w.plantScale);
  if (kg > amt) {
    // (with less on the land, a big mouthful empties a cell: the rest of the bite comes from the same plants in the cells round it)
    if (w.plantScale < 1) { let more = kg - amt; const cx = c % w.W, cy = (c / w.W) | 0, L = w.amt[l]; for (let k = 0; k < 8 && more > 0; k++) { const nx = cx + DX[k], ny = cy + DY[k]; if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue; const nc = ny * w.W + nx; if (w.bank[nc] !== a.bank && a.bank !== 2) continue; const t = L[nc] < more ? L[nc] : more; L[nc] -= t; more -= t; } kg -= more; }
    else kg = amt;
  }
  w.amt[l][c] = amt - kg < 0 ? 0 : amt - kg;
  if (l < 3) sim.tally[a.k].plantKg[l] += kg;   // (round nine: the plants shared out, for the run log)
  gain(sim, a, kg * QUAL[l] * PLANT_KCAL * a.eff[l] * (l === 1 ? a.hShrub : l === 2 ? a.hHigh : l === 3 ? a.smallK : 1) * (l < 3 ? a.digest : ANIMAL_FOOD), WET[l]);
  return v;
}
// (food reaches its reserves, less the share a caring parent passes to its young, less what its parasites take)
// (WATER FROM FOOD: the food that keeps a resting body going for a day carries `wet` of that day's water with it)
export function gain(sim, a, food, wet, src = SRC_OWN) {
  sim.tally[a.k].food += food; if (PROBE !== null && PROBE.gain) PROBE.gain(sim, a, food);   // (round twenty-five: a watch-only hook for the rigs)
  if (a.grow < 1) sim.tally[a.k].yFood[bandOf(a.grow) * YSOURCES.length + src] += food;
  if (wet > 0 && a.water < 1) { a.water += food / a.restSec * a.wSec * wet; if (a.water > 1) a.water = 1; }
  if (a.worms > 0) food *= 1 - sim.T.wormShare * a.worms;
  if (a.dependents > 0) { const give = food * a.careGive; a.milk += give; food -= give; }
  a.energy += food; if (a.energy > a.eMax) a.energy = a.eMax;
}

// ---------------------------------------------------------------- choosing what to do ----
// (round ten, HIDING BY SIZE AND COVER, with "Refuges" on: how much of its usual distance an animal of its height is seen from in the
// 20 m square c: trees hide every size ("Forest hides"); brush and grass hide what is shorter than they stand, the more the shorter
// ("Brush hides the small", "Grass hides the smallest"), and less where they have been eaten down. Full brush is half the most shrubs a square
// can hold (about the thickest twentieth of the island's brush); full grass the most low plants)
// (round twenty-eight, "A raptor lying low hides in thick bushes", the game's maker's pick: a raptor lying low is as tall as it lies, about 0.4 of what it
// stands, and full bushes over it hide it by up to BUSH_HIDE; so the thicker the bushes against its lying body, the better hidden, and bushes about 0.7 as
// thick as the thickest are enough by themselves. `low`: weighed as if it lay there already, choosing where to hide)
const LIE_TALL = 0.4, BUSH_HIDE = 0.95;
export function hideAt(sim, b, c, low = false) {
  const T = sim.T, w = sim.world; let v = 1 - T.coverHide * w.forest[c];
  if (T.bushHide > 0 && T.brushHide > 0 && b.k === RAPTOR_K && (low || lowNow(T, b))) {
    const ps = (w.plantScale * (sim.S.world.plants || 1)) || 1, ht = b.ht * (1 - (1 - LIE_TALL) * T.bushHide), most = T.brushHide + Math.max(0, BUSH_HIDE - T.brushHide) * T.bushHide;
    // (how thick, against the thickest there are; never worse hidden than any raptor its height is in half that much, the line below)
    if (ht < T.brushTall) { const th = w.amt[SHRUB][c] / (LAYER_CAP[SHRUB] * ps); v *= 1 - Math.max(most * Math.min(1, th) * (1 - ht / T.brushTall), b.ht < T.brushTall ? T.brushHide * Math.min(1, 2 * th) * (1 - b.ht / T.brushTall) : 0); }
    if (T.grassHide > 0 && b.ht < T.grassTall) v *= 1 - T.grassHide * Math.min(1, w.amt[LOW][c] / (LAYER_CAP[LOW] * ps)) * (1 - b.ht / T.grassTall);
    return v; }
  if ((T.brushHide > 0 && b.ht < T.brushTall) || (T.grassHide > 0 && b.ht < T.grassTall)) {
    const ps = (w.plantScale * (sim.S.world.plants || 1)) || 1;
    if (T.brushHide > 0 && b.ht < T.brushTall) v *= 1 - T.brushHide * Math.min(1, 2 * w.amt[SHRUB][c] / (LAYER_CAP[SHRUB] * ps)) * (1 - b.ht / T.brushTall);
    if (T.grassHide > 0 && b.ht < T.grassTall) v *= 1 - T.grassHide * Math.min(1, w.amt[LOW][c] / (LAYER_CAP[LOW] * ps)) * (1 - b.ht / T.grassTall);
  }
  // (round twelve, "Small kinds hide more easily": cover hides the little scavenger and the egg thief more, by this power)
  if (T.smallHide > 0 && v < 1 && SPECIES[b.k].small === true) v = Math.pow(v, 1 + T.smallHide);
  return v;
}
// (round ten, "Run for cover": an animal shorter than the brush with a hunter near lies low where it is if the cover there would hide it by
// more than half (to 0.45 of the distance it is seen from); else it runs for the best such cover within 60 m (three 20 m squares) that it
// can reach first, on its side of the hunter. Lying low with a hunter feeding or lying up close by and not coming its way, it slips away
// at a walk to such cover farther from it. As it goes low, the hunters after it look again at once. False: no cover in reach, it runs as before)
const HIDE_ENOUGH = 0.45;
// (only the small run for cover: under 50 kg, a scavenger, a hatchling or a young one. A grown raptor, about 100 kg, does not: on the
// island it hid from tyrants a third of its day and went short of meals)
const COVER_KG = 50;
function coverNear(sim, a, t, minT) {
  const w = sim.world, cx = a.cell % w.W, cy = (a.cell / w.W) | 0; let best = -1, bv = 1e9;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const nx = cx + dx, ny = cy + dy; if ((dx === 0 && dy === 0) || nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue;
    const c = ny * w.W + nx; if (w.type[c] === DEEP || w.type[c] === FORD || (w.bank[c] !== a.bank && a.bank !== 2)) continue;
    const px = (nx + 0.5) * CELL, py = (ny + 0.5) * CELL, dm = Math.hypot(px - a.x, py - a.y), dt = Math.hypot(px - t.x, py - t.y);
    if (dm > 3.2 * CELL || dt < dm + 10 || dt < minT) continue;
    // (the thickest cover first, a little for being nearer, and away from the hunter)
    const h = hideAt(sim, a, c, true); if (h > HIDE_ENOUGH) continue;
    const v = h + dm / 300 + 0.3 * Math.max(0, 1 - dt / 120); if (v < bv) { bv = v; best = c; }
  }
  return best;
}
// (round twelve: is there cover that would hide it within a square of x, y (the 3 by 3 squares round it))
function coverBy(sim, a, x, y) {
  const w = sim.world, cx = Math.min(w.W - 1, Math.max(0, (x / CELL) | 0)), cy = Math.min(w.H - 1, Math.max(0, (y / CELL) | 0));
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue; if (hideAt(sim, a, ny * w.W + nx) <= HIDE_ENOUGH) return true; }
  return false;
}
function toCover(sim, a, t, prevWhy) {
  const w = sim.world, tick = sim.tick, dT = Math.hypot(t.x - a.x, t.y - a.y);
  let best = -1, pace = FLAT;
  if (hideAt(sim, a, a.cell, true) <= HIDE_ENOUGH) {
    if (dT < 40 && (t.state === REST || t.state === FEED) && !comingAt(t, a, dT)) { best = coverNear(sim, a, t, dT + 25); pace = WALK; }
    if (best < 0) { a.state = IDLE; a.why = WHY_LIE_LOW; a.threat = t; a.thinkAt = tick + ST(2); stop(a);
      // (as it goes low, the hunters after it look again at once: one too far off to find it there loses it)
      if (prevWhy !== WHY_LIE_LOW) { sim.tally[a.k].layLow++;
        for (const h of sim.animals) if (h.target === a && (h.state === STALK || h.state === CHASE) && Math.abs(h.x - a.x) + Math.abs(h.y - a.y) < 200) { h.thinkAt = tick; wake(sim, h); } }
      return true; } }
  else best = coverNear(sim, a, t, 0);
  if (best < 0) return false;
  let px = (best % w.W + 0.5) * CELL, py = (((best / w.W) | 0) + 0.5) * CELL;
  if (w.island && !a.flies) { const p = w.reachIn(best, a.x, a.y, a.m); if (p === null) return false; px = p[0]; py = p[1]; }
  a.state = HERD; a.tx = px; a.ty = py; a.pace = pace; a.why = WHY_TO_COVER; a.threat = t; a.thinkAt = tick + ST(2);
  if (prevWhy !== WHY_TO_COVER) sim.tally[a.k].toCover++; return true;
}
// (round eighteen, "Small kinds get farther away": set off for ground `dist` m from (sx, sy) on its side, for at most `most` ticks: the best of
// seven headings round straight away from it that it can walk to, the farther from the danger and the better hidden the better, and not
// into a place its family was killed; that ground becomes its home, so it does not drift back)
function setAway(sim, a, sx, sy, dist, most) {
  const w = sim.world, tick = sim.tick, d0 = Math.hypot(a.x - sx, a.y - sy), h0 = d0 > 1 ? Math.atan2(a.y - sy, a.x - sx) : a.id * 2.4;
  let best = -1e9, bx = a.x, by = a.y;
  for (const t of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
    let px = Math.max(10, Math.min(w.width - 10, a.x + Math.cos(h0 + t) * dist)), py = Math.max(10, Math.min(w.height - 10, a.y + Math.sin(h0 + t) * dist));
    const c = w.cellAt(px, py); if (w.type[c] === DEEP || w.type[c] === FORD || w.isWater(c) || (w.bank[c] !== a.bank && a.bank !== 2)) continue;
    if (w.island && !a.flies) { const q = w.reachIn(c, a.x, a.y, a.m); if (q === null) continue; px = q[0]; py = q[1]; }
    const v = Math.hypot(px - sx, py - sy) - 150 * hideAt(sim, a, w.cellAt(px, py)) - (a.bad !== null ? 600 * (1 - badAt(a, px, py, 1)) : 0);
    if (v > best) { best = v; bx = px; by = py; }
  }
  if (best === -1e9) return;
  a.awX = bx; a.awY = by; a.awUntil = tick + Math.min(most, secs(Math.hypot(bx - a.x, by - a.y) / (a.walk * a.slow + 0.01) * 2)); a.awWhy = WHY_SLIP_AWAY; a.homeX = bx; a.homeY = by;
  sim.tally[a.k].slipAway++;
}
// (round nineteen, "Duck-bills wary of hunters" and "Fishers wary of hunters": it walks off WARY_STEP m from where the hunters it noticed are
// on the whole, on the side away from them; a duck-bill leans toward the middle of its herd (the herd notices the same hunters and walks off
// together), a fisher toward water it can fish; never into the sea or the river. A hunter within the distance it would take it for a danger
// and it goes at a trot)
function waryOff(sim, a, hx, hy, close) {
  const w = sim.world, tick = sim.tick, d0 = Math.hypot(a.x - a.wyX, a.y - a.wyY), h0 = d0 > 1 ? Math.atan2(a.y - a.wyY, a.x - a.wyX) : a.id * 2.4, fisher = a.k === FISHER_K;
  if (!(prevWhy === WHY_WARY && tick - a.wyGo < TPD / 16 && Math.hypot(a.wyTx - a.wyX, a.wyTy - a.wyY) > d0 + 0.5 * WARY_STEP && Math.hypot(a.wyTx - a.x, a.wyTy - a.y) > 15)) {
    let best = -1e9, bx = a.x, by = a.y;
    for (const t of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) {
      let px = a.x + Math.cos(h0 + t) * WARY_STEP, py = a.y + Math.sin(h0 + t) * WARY_STEP;
      if (hx >= 0 && !fisher) { px += 0.5 * (hx - a.x); py += 0.5 * (hy - a.y); }
      px = Math.max(10, Math.min(w.width - 10, px)); py = Math.max(10, Math.min(w.height - 10, py));
      const c = w.cellAt(px, py); if (w.type[c] === DEEP || w.type[c] === FORD || w.isWater(c) || (w.bank[c] !== a.bank && a.bank !== 2)) continue;
      if (w.island && !a.flies) { const q = w.reachIn(c, a.x, a.y, a.m); if (q === null) continue; px = q[0]; py = q[1]; }
      let v = Math.hypot(px - a.wyX, py - a.wyY);
      if (fisher) { const f = bestFish(w, w.cellAt(px, py), 3); v += f >= 0 && w.amt[FISH][f] > FISH_LOW ? 100 : 0; }
      if (v > best) { best = v; bx = px; by = py; }
    }
    if (best === -1e9 || best < d0 + 20) return idleHere(sim, a);
    a.wyTx = bx; a.wyTy = by; a.wyGo = tick; sim.tally[a.k].waryOff++;
    if (fisher) { a.fishShun = w.cellAt(a.wyX, a.wyY); a.fishShunT = tick + TPD / 8; }
  }
  a.state = HERD; a.tx = a.wyTx; a.ty = a.wyTy; a.why = WHY_WARY; a.pace = close ? TROT : WALK; a.thinkAt = tick + ST(3);
}
function idleHere(sim, a) { a.state = IDLE; a.why = WHY_WARY; a.thinkAt = sim.tick + ST(3); }
// (the raptor it slips away from: a way off already set that still leads well away from it, or a new one; false if it found none)
function slipFrom(sim, a, t, d) {
  const tick = sim.tick, D = AWAY_D * sim.T.smallAway;
  if (!(tick < a.awUntil && Math.hypot(a.awX - t.x, a.awY - t.y) > 0.6 * D)) setAway(sim, a, t.x, t.y, D, TPD / 2);
  if (!(tick < a.awUntil)) return false;
  a.state = HERD; a.tx = a.awX; a.ty = a.awY; a.why = a.awWhy; a.pace = d < 100 ? TROT : WALK; a.threat = t; a.thinkAt = tick + ST(2); return true;
}
// (round eighteen, "... leave for good": what a place is worth to it for the places its family was killed, 1 far from them down to 1 - k at one)
function badAt(a, x, y, k) { let v = 1; const B = a.bad; for (let i = 0; i < B.length; i += 2) { const d = Math.hypot(B[i] - x, B[i + 1] - y); if (d < BAD_R) v *= Math.max(0.05, 1 - k * (1 - d / BAD_R)); } return v; }
// (round eighteen: ROOM TO LIE DOWN. The bodies are kept apart by their hips-to-chest boxes, so two lying tyrants could have their tails
// and necks through each other: seen in a film, a pack all lying down in the one best spot. So each lies a little under half their two
// whole lengths from every other that lies near or is on its way to its own place)
const LIE_ROOM = 0.42, LYN = []; let nLYN = 0;
function lyingNear(sim, a, r) {
  const gr = sim.grid, A = sim.animals; nLYN = 0;
  const bx0 = Math.max(0, ((a.x - r) / BUCKET) | 0), bx1 = Math.min(gr.gw - 1, ((a.x + r) / BUCKET) | 0), by0 = Math.max(0, ((a.y - r) / BUCKET) | 0), by1 = Math.min(gr.gh - 1, ((a.y + r) / BUCKET) | 0);
  for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (let j = gr.head[by * gr.gw + bx]; j >= 0; j = gr.next[j]) {
    const b = A[j]; if (b === undefined || b === a || !b.alive || b.flies || b.m < TINY || !(b.state === REST || b.why === WHY_TO_LIE)) continue; LYN[nLYN++] = b; }
}
function roomAt(a, x, y, room = LIE_ROOM) {
  for (let i = 0; i < nLYN; i++) { const b = LYN[i], to = b.state !== REST; if (Math.hypot((to ? b.lieX : b.x) - x, (to ? b.lieY : b.y) - y) < room * (a.len + b.len)) return false; }
  return true;
}
// (the nearest clear place to its best spot: out from it in a widening ring, a third of its length or so at a time; none clear: the spot itself)
function clearSpot(sim, a, x, y, room = LIE_ROOM) {
  const w = sim.world; lyingNear(sim, a, LIE_CELLS * CELL * 1.5 + 2 * a.len); if (roomAt(a, x, y, room)) return [x, y];
  const st = w.island ? w.stretchAt(a.x, a.y, a.m) : 0;
  for (let k = 1; k <= 40; k++) { const r = 0.4 * a.len * Math.sqrt(k), t = k * 2.39996 + a.id, px = x + Math.cos(t) * r, py = y + Math.sin(t) * r;
    if (px < 4 || py < 4 || px > w.width - 4 || py > w.height - 4 || !roomAt(a, px, py, room)) continue; const c = w.cellAt(px, py);
    if (w.type[c] === DEEP || w.type[c] === FORD || w.isWater(c) || (w.bank[c] !== a.bank && a.bank !== 2) || (w.island && (!w.canWalk(px, py, a) || w.stretchAt(px, py, a.m) !== st))) continue;
    return [px, py]; }
  return [x, y];
}
// (a run with somebody in it, on an island with a clearing for them: they come near enough to see that a herd which lay down where it stood lay through each other, a beak in the next one's side. So
// whatever would lie down to sleep with too little room walks to the nearest clear place first; one that cannot get there in a minute lies down where it is)
const BED_ROOM = 0.52;
function toBed(sim, a) {
  const tick = sim.tick; if (!sim.world.clearing || a.flies || a.m < TINY) return false; const on = prevWhy === WHY_TO_LIE && a.lieX >= 0;
  if (!on) { lyingNear(sim, a, 4 * a.len + 20); if (roomAt(a, a.x, a.y, BED_ROOM)) return false; const [x, y] = clearSpot(sim, a, a.x, a.y, BED_ROOM); if (Math.hypot(x - a.x, y - a.y) < 0.5) return false; a.lieX = x; a.lieY = y; a.lieT = a.lieG = tick; }
  if (tick - a.lieG > ST(60) || Math.hypot(a.lieX - a.x, a.lieY - a.y) < 1 + 0.06 * a.len) return false;
  a.state = WANDER; a.tx = a.lieX; a.ty = a.lieY; a.pace = STROLL; a.why = WHY_TO_LIE; a.thinkAt = tick + ST(3); return true;
}
// (round eighteen, FULL HUNTERS LIE UP: where it lies up. Within LIE_CELLS squares of where it stands: by its own (the middle of its pack
// or herd, else its partner), in shade (trees), by water, and by the body it fed at in the last half day, and as near as those allow; the
// place is kept a quarter of a day, or as long as it lies there, unless its pack moves off. It strolls there and lies down, awake)
// (round nineteen, FULL HUNTERS LEAVE THE BODY, the game's maker: "I feel like the big hunters should leave once they are full (if they don't,
// then let's make them)". Measured on main (rigs/ecosystem-rt19 bodies19.mjs): a full mid hunter or tyrant lay up by the body it ate from, went
// back to it for a top-up whenever it was a little less than full, and so held it, the raptors turning away from it. The distance smaller
// hunters give a hunter at a body, from their own rules: "Weigh danger before setting out" with "Danger whatever it is doing" at its widest
// (1.5 x TURN_AT x (2 + 3 x a caution of 1)), twice that for a mid hunter with "Raptors wary of mid hunters", or as far as a raptor thinks less
// of a body where it saw one (WARY_R); "Give way" (50 m + twice its reach) if that is farther. The fuller it is, the farther it goes: half
// that distance just past "Full hunters lie up"'s start, all of it when nearly full, times the number)
function awayOf(sim, a, fullK) {
  const T = sim.T, nk = a.k === MID_K && T.raptorWary > 0 ? 1 + T.raptorWary : 1;
  return (Math.max(50 + 2 * a.reachD, 1.5 * TURN_AT * 5 * nk, nk > 1 ? WARY_R : 0) + LEAVE_PAST) * T.fullLeave * (0.5 + 0.5 * fullK);
}
// (a full hunter still close to the body it ate from walks off from it, to the side its pack or its home lies (else straight away from it), and
// then lies up out there (lieUpAt with `away`); false when there is nothing to leave or it is far enough already)
function leaveBody(sim, a, fullK, hx, hy) {
  const c = a.mealC, tick = sim.tick, w = sim.world;
  if (c === null || c.meat < 1 || tick - a.mealT > TPD / 2) return false;
  const D = awayOf(sim, a, fullK), d = Math.hypot(a.x - c.x, a.y - c.y);
  if (d >= 0.8 * D) return false;
  if (!(a.lvC === c && tick - a.lvT < TPD / 4 && Math.hypot(a.lvX - c.x, a.lvY - c.y) >= 0.8 * D)) {
    let ux = 0, uy = 0; const px = hx >= 0 ? hx : a.homeX, py = hx >= 0 ? hy : a.homeY, dp = Math.hypot(px - c.x, py - c.y);
    if (dp > 10) { ux = (px - c.x) / dp; uy = (py - c.y) / dp; } else if (d > 1) { ux = (a.x - c.x) / d; uy = (a.y - c.y) / d; } else { ux = Math.cos(a.id); uy = Math.sin(a.id); }
    // (the first of eight ways round, starting from that side, that leads to ground it can stand on at that distance)
    let tx = a.x, ty = a.y, ok = false;
    for (let i = 0; i < 8 && !ok; i++) { const th = Math.atan2(uy, ux) + (i === 0 ? 0 : (i & 1 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 4), R = D + LEAVE_PAST;
      const qx = Math.max(4, Math.min(w.width - 4, c.x + Math.cos(th) * R)), qy = Math.max(4, Math.min(w.height - 4, c.y + Math.sin(th) * R)); const cc = w.cellAt(qx, qy);
      if (w.island && !a.flies) { if (!w.canWalk(qx, qy, a) || w.stretchAt(qx, qy, a.m) !== w.stretchAt(a.x, a.y, a.m)) { const q = w.reachIn(cc, a.x, a.y, a.m); if (q === null || Math.hypot(q[0] - c.x, q[1] - c.y) < 0.8 * D) continue; tx = q[0]; ty = q[1]; ok = true; continue; } }
      else if (w.isWater(cc)) continue;
      tx = qx; ty = qy; ok = true; }
    if (!ok) return false;
    a.lvC = c; a.lvT = tick; a.lvX = tx; a.lvY = ty;
  }
  if (prevWhy !== WHY_LEAVE_BODY) sim.tally[a.k].leftBody++;
  a.state = WANDER; a.tx = a.lvX; a.ty = a.lvY; a.pace = WALK; a.why = WHY_LEAVE_BODY; a.thinkAt = tick + ST(4); return true;
}
function lieUpAt(sim, a, hx, hy, wd, away = 0) {
  const w = sim.world, tick = sim.tick;
  // (once lying there it stays while its pack lies about it, not following every shift of the pack's middle)
  const lying = prevWhy === WHY_LIE_UP && a.state === REST;
  // (its old place may have been taken while it drank or ate)
  if (!lying) lyingNear(sim, a, (LIE_CELLS + 1) * CELL + 2 * a.len);
  // (round nineteen, "Full hunters leave the body": `away` (m) is how far from the body it ate from it means to lie; a place nearer than that is given up)
  const mc = away > 0 && a.mealC !== null && a.mealC.meat >= 1 && tick - a.mealT <= TPD / 2 ? a.mealC : null;
  if (!(a.lieX >= 0 && (lying || (tick - a.lieT < TPD / 4 && roomAt(a, a.lieX, a.lieY))) && Math.hypot(a.lieX - a.x, a.lieY - a.y) < (LIE_CELLS + 1) * CELL && (hx < 0 || Math.hypot(hx - a.lieX, hy - a.lieY) < (LIE_CELLS + (lying ? 2 : 0)) * CELL) && (mc === null || Math.hypot(a.lieX - mc.x, a.lieY - mc.y) >= 0.8 * away))) {
    const p = hx < 0 && a.partner !== null && a.partner.alive ? a.partner : null, meal = tick - a.mealT < TPD / 2, cx = a.cell % w.W, cy = (a.cell / w.W) | 0, dz = sim.T.midKeep > 0 && a.k === MID_K && nDz > 0;
    let best = -1e9, bx = a.x, by = a.y;
    for (let dy = -LIE_CELLS; dy <= LIE_CELLS; dy++) for (let dx = -LIE_CELLS; dx <= LIE_CELLS; dx++) {
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue;
      const c = ny * w.W + nx; if (w.type[c] === DEEP || w.type[c] === FORD || w.isWater(c) || (w.bank[c] !== a.bank && a.bank !== 2)) continue;
      const here = dx === 0 && dy === 0, px = here ? a.x : (nx + 0.5) * CELL, py = here ? a.y : (ny + 0.5) * CELL;
      let v = 0.5 * w.forest[c] + 0.3 * Math.max(0, 1 - wd.d[c] / 3) - Math.hypot(px - a.x, py - a.y) / 150;
      if (hx >= 0) v -= Math.hypot(px - hx, py - hy) / 60; else if (p !== null) v -= Math.hypot(px - p.x, py - p.y) / 60;
      if (mc !== null) v -= 3 * Math.max(0, 1 - Math.hypot(px - mc.x, py - mc.y) / (0.9 * away)); else if (meal) v -= Math.hypot(px - a.mealX, py - a.mealY) / 80;
      if (dz) v -= 2 * dangerAt(px, py);   // (round twenty-one, "Mid hunters keep from tyrants about to hunt": a place away from the dangers it saw)
      if (v <= best) continue;
      if (!here && w.island && !a.flies && !w.canWalk(px, py, a)) { const q = w.reachIn(c, a.x, a.y, a.m); if (q === null) continue; best = v; bx = q[0]; by = q[1]; continue; }
      best = v; bx = px; by = py;
    }
    const at = clearSpot(sim, a, bx, by); a.lieX = at[0]; a.lieY = at[1]; a.lieT = a.lieG = tick;
  }
  const there = 1.6 + 0.1 * a.len;   // (as near its own place as that: a tyrant 2.8 m, a raptor under 2)
  // (a place it cannot get to, trees or a bank in the way, it gives up on after two minutes or so: it lies where it is)
  if (prevWhy !== WHY_TO_LIE && !lying) a.lieG = tick;   // (it sets off: only the walk itself counts, not what it did between)
  if (tick - a.lieG > ST(120) && Math.hypot(a.lieX - a.x, a.lieY - a.y) >= there) { a.lieX = a.x; a.lieY = a.y; }
  if (prevWhy !== WHY_LIE_UP && prevWhy !== WHY_TO_LIE) sim.tally[a.k].lieUps++;
  if (Math.hypot(a.lieX - a.x, a.lieY - a.y) < there) { a.state = REST; a.why = WHY_LIE_UP; a.thinkAt = tick + ST(5); }
  else { a.state = WANDER; a.tx = a.lieX; a.ty = a.lieY; a.pace = STROLL; a.why = WHY_TO_LIE; a.thinkAt = tick + ST(4); }
}
// (standing still it is seen 0.3 nearer, as ever; one waiting in ambush more; round ten, "Lying low": one lying down, or lying low in
// cover from a hunter, nearer still, the more the smaller it is)
export const lowNow = (T, b) => T.toCover > 0 && b.why === WHY_LIE_LOW && b.state === IDLE;
function stillOf(T, b) {
  if (b.v >= 0.03) return 1;
  let k = b.why === WHY_AMBUSH && b.state === IDLE && T.ambush > 0 ? 0.7 * (1 - 0.4 * T.ambush) : 0.7;
  if (T.lieLow > 0 && (b.state === REST || lowNow(T, b))) { const l = 1 - T.lieLow * Math.max(0, 1 - b.ht / 3); if (l < k) k = l; }
  return k;
}
function think(sim, a) {
  const T = sim.T, g = a.g, w = sim.world, tick = sim.tick, Bal = sim.S.balance, A = sim.animals, rng = sim.rng, gr = sim.grid;
  // (round thirteen: bitten by a hunter in the sea, it runs from it out of the water, before anything else)
  if (a.seaFleeT > tick && a.seaThreat !== null && a.seaThreat.alive && w.seaDepth(a.x, a.y) > 0) { a.state = FLEE; a.threat = a.seaThreat; a.why = WHY_SEA_BIT; a.target = null; a.thinkAt = tick + ST(1); return; }
  const asleep = a.state === REST && a.why !== WHY_LIE_UP, light = sim.light, adult = a.grow >= 1, herds = Bal.herds;   // (round eighteen: a full hunter lying up lies awake)
  let see = T.sight * 0.08 + a.seeD * light + a.seeN * (1 - light), hear = a.hear, nose = a.nose;
  // (round two, WOKEN IN THE DARK: a sleeper roused by a hunter's charge or a blow (rouse) wakes with its senses full, and the hunter counts as seen)
  const roused = T.rouse > 0 && tick - a.rouseT < ST(10) && a.rouser !== null && a.rouser.alive;
  if (asleep && !roused) { see *= 0.3; hear *= 0.7; nose *= 0.6; }
  if (a.sick > 0) { see *= 0.8; nose *= 0.8; }
  // (A LONGER REACH ON SMALL LAND, round seven: a hunter's senses stretch with how few animals the land holds)
  const rk = (a.eats & B_MEAT) !== 0 ? sim.reachK : 1; if (rk > 1) { see *= rk; hear *= rk; nose *= rk; }
  const e = a.energy / a.eMax, hunger = 1 - e;
  const PB = PROBE !== null && PROBE.on(sim, a, e);
  const st = a.state, hunting = st === STALK || st === CHASE, prevT = a.target; prevWhy = a.why; const prevFood = a.food;
  // (HUNGER DRIVES THE HUNT, with its number above 0: how hard hunger is driving a hunter, 0 from a fifth empty to 1 at
  // four fifths empty (sooner with the number higher). It settles for slimmer chances, risks more, chases longer, goes
  // nearer armed animals and gets up from rest sooner; a well-fed one is as before)
  const K = (a.eats & B_MEAT) !== 0 && T.hungerHunt > 0 ? Math.min(1, T.hungerHunt * Math.max(0, Math.min(1, (hunger - 0.2) / 0.6))) : 0; a.hungerK = K;
  // (it does not set out on a hunt too tired to finish it; once on one, it sees it through: see the weighing below)
  const ehOn = T.herdGo > 0 && a.k === RAPTOR_K && a.grow >= 0.5, ehGo = ehOn && (prevWhy === WHY_HERD_GO || prevWhy === WHY_HERD_FOLLOW || tick - a.ehArr < TPD / 16);   // (round twenty-one)
  // (round twenty-one: a hungry raptor that walked to a herd with young went there by day in place of sleeping, so it comes there tired; the hungrier
  // it is the more it may set on what it came for that tired: tiredness only steers what it chooses, it runs no slower for it (measured: arrived,
  // they were too tired to hunt and lay down beside the herd). Rest below weighs it by the same degree, once the young or weak one is in sight)
  const ehTired = ehGo ? Math.min(1, T.herdGo) * smooth01((hunger - 0.5) / 0.3) : 0;
  const hunter = (a.eats & B_MEAT) !== 0, canHunt = hunter && tick >= a.cool && (!Bal.fullRest || e < T.huntBelow) && ((a.wind > 0.5 && a.tired < 0.85 + 0.3 * K + ehTired) || hunting);
  // (round eighteen, FULL HUNTERS LIE UP, the game's maker: "teach hunters to rest when they are full instead of roaming all day". How
  // full it is, 0 up to a little over half full (FULL_FROM) rising smoothly to 1 nearly full (FULL_AT): the fuller, the more lying up is
  // worth and the less a stroll or a body far off. Watched on main (rigs/ecosystem-rt18 days18.mjs): full hunters walked most to bodies
  // farther off, strolled with nothing pressing, and were driven off bodies by bigger hunters; mates and herding were a small part)
  // (the hunters only: the little scavenger and the egg thief, which live mostly on insects, plants and eggs, eat as before)
  const fullK = T.fullLie > 0 && hunter && a.grow >= 0.5 && SPECIES[a.k].small !== true ? smooth01((e - FULL_FROM) / (FULL_AT - FULL_FROM)) : 0;
  if (fullK > 0 && st === FEED && a.food !== null && a.food.meat !== undefined) { a.mealX = a.food.x; a.mealY = a.food.y; a.mealT = tick; a.mealC = a.food; }
  // (a parent with young beside it, if it is one to defend them, counts as dangerous whatever could hurt THEM)
  const myTough = a.dependents > 0 && g[G.defence] > 0.3 ? a.tough * 0.06 : a.tough;
  // (round two, "Breeds with young at her side": at 1 a mother whose last young are still in her care comes ready in the next season all the same)
  // (round three, the game's maker: "no mating ... if the population is at maximum": with "No mating when full" she does not come
  // ready while her kind has no room for one more young; she stays ready to come in the moment room opens, in this season)
  // (round twelve, "Small kinds breed faster and cheaper" (the little scavenger and the egg thief, the game's maker's buffs for a kind that dies
  // out): the least time between clutches divided by one more than it, and fed well enough to breed at a quarter less at 1; her eggs cost her
  // less too (layNest))
  const smallA = SPECIES[a.k].small === true, sB = smallA ? T.smallBreed : 0;
  const ready = a.sex === 1 && adult && a.gravid === 0 && a.nest === null && (a.dependents === 0 || T.breedYoung > 0) && tick - a.lastBred > T.breedGap * TPY / (1 + sB) && e > T.breedReserve * (1 - 0.25 * Math.min(1, sB)) && inSeason(sim) && !(T.fullNoMate > 0 && sim.roomNow && sim.roomNow[roomIx(sim, a)] < 1);
  // (round twenty-three, "The leader mates first": when she came ready in this season)
  const lfOn = T.leaderFirst > 0 && T.maleJoin > 0 && T.joinFather > 0; if (lfOn && ready) { const sN = seasonNo(sim); if (a.rdyS !== sN) { a.rdyS = sN; a.rdyT = tick; } }
  const pal = a.partner !== null && a.partner.alive && Math.abs(a.partner.x - a.x) + Math.abs(a.partner.y - a.y) < HERD_R ? a.partner : null;
  const herd0 = a.herdN, packK = (herds ? 1 + Math.min(3, a.herdN) * 0.7 * g[G.herding] * (0.5 + g[G.intelligence]) : 1) + (pal !== null ? 0.7 * (0.5 + g[G.intelligence]) : 0);   // (a partner hunts with it)
  let R = see * 1.8; if (hear > R) R = hear; if (nose > R) R = nose; if (R < 60) R = 60;
  // (round nineteen, "Duck-bills wary of hunters" and "Fishers wary of hunters": it looks (1 + the number) times as far for hunters, within the most any animal looks)
  const waryN = a.k === DUCK_K ? T.duckWary : a.k === FISHER_K ? T.fisherWary : 0; if (waryN > 0) R *= 1 + waryN;
  if (R > MAXR * rk) R = MAXR * rk;
  const R2 = R * R, x = a.x, y = a.y, coverOn = Bal.refuges, groundsOn = T.groundSize > 0;

  // -- look around: who is near, who is dangerous, who is prey, who is a mate, where the herd is --
  a.shun = null; let shunD = 1e9;
  // (its standing as one to follow to new ground: a roamer, the older and the better at remembering the more so)
  const myS = g[G.roaming] * (0.5 + Math.min(1, (tick - a.born) / a.lifeSteps)) * (0.5 + g[G.memory]); let lead = null, leadS = myS;
  nDz = 0; let keepClear = false, keepR = 0, tdB = null, tdS = 1e9, packN = 0;
  let gPrey = null, gS = -1e9, gEV = 0, hPrey = null, hS = -1e9, hEV = 0, hSure = 0;   // (round ten: the best hard prey, "Hard prey last")
  // (round four, found by a batch: a tyrant that found no way to one of a herd beyond a steep band turned to the next, found no way
  // to it either, and back, two thousand hunts begun a day for a year. Animals near a place it has just found no way to, from where it
  // stands, are not prey for it for a while)
  // (and one whose hunt has just ended with no way to its quarry, as a spread herd wandered beyond a steep band (seed 5006, a
  // thousand hunts begun a day), begins none from where it stands for a sixteenth of a day: it must move on first)
  const nwOn = sim.world.island && tick - a.noWayT < TPD / 8 && Math.abs(a.x - a.noWayAx) + Math.abs(a.y - a.noWayAy) < 20, nwHunt = tick - a.nwHuntT < TPD / 16 && Math.abs(a.x - a.nwHuntX) + Math.abs(a.y - a.nwHuntY) < 20;
  let turned = false, threat = null, threatD = 1e9, threatU = 0, prey = null, preyS = -1e9, mate = null, mateS = -1e9, herdN = 0, hx = 0, hy = 0, runner = null, rival = null, rivalD = 1e9, defend = null, nearD = 1e9, nearX = 0, nearY = 0;
  // (round fourteen, "Species keep to their own" (the game's maker: "I'd like them to each have their own families and only mate with the
  // same species if we can manage that. It's totally fine if they hang out near each other"): with it on, herdN, hx, hy, packN and the
  // leader count only its own species (its family: the herd it keeps with, the pack it hunts with); compN, cx, cy count every one of its
  // kind near it (company: safety in numbers, the lookout, the spacing). With it off the two are the same, as before)
  const ownSp = T.ownSpecies > 0; let compN = 0, cx = 0, cy = 0;
  const bx0 = Math.max(0, ((x - R) / BUCKET) | 0), bx1 = Math.min(gr.gw - 1, ((x + R) / BUCKET) | 0), by0 = Math.max(0, ((y - R) / BUCKET) | 0), by1 = Math.min(gr.gh - 1, ((y + R) / BUCKET) | 0);
  // (nearest first, ring by ring; only when the map is packed far beyond what the land can feed does it stop early,
  // once it has taken in the nearest 1,500: that keeps the work in bounds, and a crowd that thick hides what is behind it)
  const cbx = (x / BUCKET) | 0, cby = (y / BUCKET) | 0; let looked = 0; const ringMax = R > 5 * BUCKET ? 14 : 5;
  const wantPal = T.pairUp > 0 && a.landless && a.partner === null && adult && a.sex === 0;
  const wantFoster = a.grp !== null && a.momRef === null && a.grow < T.familyYoung && (a.famRef === null || !a.famRef.alive) && (a.eats & B_MEAT) !== 0;
  let palB = null, palD = 1e9, foster = null, fosterD = 400, woo = null;
  const wooed = T.rivalBlows > 0 && adult && a.sex === 0 && tick - a.contestAt > TPD && a.energy > 0.3 * a.eMax;
  // (round seven: the nearest plant eater a remembering hunter noticed; a smaller plant eater's nearest big armed herd animal of
  // another kind; whether a ready female of its kind is in reach of a male, for "Grounds only if no mate"; the hunter it saw)
  const hmOn = (T.huntMemory > 0 || T.huntWater > 0) && hunter && sim.smart, smallPE = !hunter && a.adult < 1000, gwMale = T.groundsWay > 0 && T.breedGrounds > 0 && a.sex === 0 && adult, ambushing = T.ambush > 0 && st === IDLE && a.why === WHY_AMBUSH;
  let peB = null, peD = 1e9, gB = null, gD = 1e9, femNear = false, sawH = null; preyEV = 0; preySure = 0;
  // (round seven: how much a pack counts on flank blows; a mother's young about her, for "Young stay with the herd")
  const flankK = T.packFlank > 0 && T.angles > 0 && packK > 1.4 ? 0.6 * (T.sideBlow - 1) * T.angles * T.packFlank : 0, momY = T.youngStay > 0 && a.dependents > 0 && !hunter; let yx = 0, yy = 0, yn = 0;
  const mingleOn = T.mingle > 0 && hunter; let nC = 0;
  // (round four, "Easiest worth having": a pack hunter weighs a lone giant plant eater as a takedown, last of all)
  const choose = T.preyChoice > 0 && hunter, bigOn = choose && herds && g[G.herding] > 0.4;
  // (round eight, "Where the ground is" at 1: it remembers where it saw the most grown animals of the other sex of its kind)
  const memMates = T.breedGrounds > 0 && T.groundsAdapt > 0 && T.groundsAdapt < 1.5 && a.grow >= 0.5; let mN = 0, mX = 0, mY = 0;
  // (round eight, "Mothers stand at the young one's side": her young about her, and whether a hunter is after one of them)
  // (her young: those in her care, and her own hatchlings still under half grown after her care has ended)
  const momS = (T.standBy > 0 || T.sizeUp > 0) && !hunter && a.sex === 1 && adult && (a.dependents > 0 || a.kids > 0); nYg = 0;
  // (round eight, "Mothers size up the hunter": the hunters it notices, its herd mates close enough to stand with it, and a mother of
  // its herd standing guard near it)
  const sizeOn = T.sizeUp > 0 && !hunter; nHn = 0; nSm = 0; nSh = 0; let standMate = null;
  const hideMe = T.toCover > 0 && coverOn && a.m < COVER_KG && a.ht < T.brushTall;   // (round ten: a small animal that runs for cover)
  const waryR = T.raptorWary > 0 && a.k === RAPTOR_K ? 1 + T.raptorWary : 1;   // (round seventeen: how many times as far off a raptor notices a mid hunter and keeps from it)
  // (round twenty, "Raptors seek their own": a grown raptor notes the nearest of its species it sees beyond its company)
  const joinOn = T.raptorJoin > 0 && a.k === RAPTOR_K && a.grow >= 1; let kinB = null, kinD = 1e9;
  const pkN = T.packKeep > 0 && a.k === RAPTOR_K ? T.packKeep : 0;   // (round twenty-two, "Raptors keep with their pack")
  // (round twenty-five, "A pack goes together" (`packTogether`): its pack, and the nearest grown one of it within PT_R that is at or on its way
  // to water or a body)
  const ptOn = T.packTogether > 0 && a.k === RAPTOR_K && a.grow >= 1, myPk = ptOn ? (a.ground !== null ? a.ground : a.grp) : null; let ptB = null, ptD = 1e9;
  // (round twenty-four, "The biggest female leads a raptor pack": the female its pack follows, when it is not she; seeL, whether it sees her near)
  const myL = T.femaleLead > 0 && a.k === RAPTOR_K ? leaderOf(a) : null; let seeL = false;
  // (ROUND TWENTY-SIX, raptor packs. "A raptor that ran goes back to its pack" and "A pack makes a show at a fed mid hunter": its own pack; its pack
  // mates it sees (where its pack is) and those near it; those close enough to stand with it in a show, and the hunter one of them already makes a
  // show at; the bigger hunter it could make a show at. For a hunter: the raptors making a show at it, the nearest, and since when)
  const rapG = a.k === RAPTOR_K && a.grow >= 1, fbN = rapG && T.fledBack > 0 ? T.fledBack : 0, shN = rapG && T.packShow > 0 ? T.packShow : 0;
  const myPk26 = fbN > 0 || shN > 0 ? (a.ground !== null ? a.ground : a.grp) : null; let pmN = 0, pmSX = 0, pmSY = 0, pmNear = 0, shM = 0, shJoin = null, shB = null, shV = 0;
  const gpOn = T.packShow > 0 && a.k !== RAPTOR_K && (a.eats & B_PREY) !== 0 && a.grow > 0.5; let gpN = 0, gpB = null, gpD = 1e9, gpNear = 0, gpM = 0;
  // ("A pack sizes up prey by the mates hunting it" and "The pack gathers before it starts": the pack mates near it on each animal, and those in
  // hearing that would come; "A pack cuts one out of a herd": a pack mate's part, and the herd being driven)
  const psN = T.packSize > 0 && a.k === RAPTOR_K && herds && g[G.herding] > 0.4 && (canHunt || hunting) ? T.packSize : 0, gaOn = psN > 0 && T.packGather > 0 && a.grow >= 1 && canHunt && !hunting && !(a.gaBy !== null && a.gaBy.alive && a.gaBy.why === WHY_GATHER);
  if (psN > 0) packMates(sim, a, gaOn); else { nPM = 0; nFree = 0; }
  const pkTop = 1 + pmMax + nFree, gaBar = T.huntBar * (1 - 0.5 * K); let gaB = null, gaS = -1e9;
  const cutDv = T.cutOut > 0 && a.role === ROLE_CATCH && a.drBy !== null && a.drBy.alive ? a.drBy : null, cutP = cutDv !== null && hunting ? prevT : null;
  const cutK = cutP !== null && cutP.alive && (cutDv.drPh === 2 || cutP.state === FLEE) ? T.cutOut : 0;
  // (round twenty, "Starving raptors try the young at a herd's edge": how starving it is, 0 at half empty to 1 at four fifths empty)
  const edgeN = T.edgeTry > 0 && a.k === RAPTOR_K && a.grow >= 0.5 ? T.edgeTry : 0, starveK = edgeN > 0 ? smooth01((hunger - 0.5) / 0.3) : 0;
  // (round twenty, "Duck-bills raise the alarm": a herd mate's alarm about a hunter, still fresh)
  const alarmOn = T.herdAlarm > 0 && a.alarmBy !== null && tick - a.alarmT < ALARM_T;
  // (round twenty, "Raptors weigh a hunter by what it is doing": the number, for a raptor half grown or more)
  const rw = T.raptorWeigh > 0 && a.k === RAPTOR_K && a.grow >= 0.5 ? T.raptorWeigh : 0; bodyW = rw;
  // (round twenty-one, "Mid hunters keep from tyrants about to hunt": the number, for a mid hunter; and how soon the danger it keeps clear of will hunt)
  const mkN = T.midKeep > 0 && a.k === MID_K ? T.midKeep : 0; let mkB = null, mkW = 0;
  // (round twenty-two, "Mid hunters feed as long as they dare": the number, for a mid hunter half grown or more; the bigger hunters it weighs)
  const dN = T.midDare > 0 && a.k === MID_K && a.grow >= 0.5 ? T.midDare : 0; nDr = 0;
  // (round nineteen, "Duck-bills wary of hunters" and "Fishers wary of hunters": the number for its kind, and the hunters it notices far off,
  // each weighed by how near it is: their weight, and where they are on the whole)
  let wyS = 0, wyX = 0, wyY = 0, wyND = 1e9, wyNA = 0, wyK = 0;   // (wyK, round twenty: the most any hunter it counted weighed, 0.1 to 1)
  // (round eighteen, "Small kinds live in pairs and threes": a grown one's nearest two grown companions of its species (not its own young nor
  // its mother) and how many more are about)
  const spreadOn = smallA && T.smallSpread > 0 && adult; let rapND = 1e9, rapNV = 0; let s1 = null, s1D = 1e9, s2 = null, s2D = 1e9, crN = 0, crX = 0, crY = 0;
  for (let o = 0; o < RING.length; o += 3) {
    if (looked > LOOK_MOST && RING[o + 2] > 1) break;
    if (RING[o + 2] > ringMax) break;
    const bx = cbx + RING[o], by = cby + RING[o + 1]; if (bx < bx0 || bx > bx1 || by < by0 || by > by1) continue;
    for (let j = gr.head[by * gr.gw + bx]; j >= 0; j = gr.next[j]) {
    const b = A[j]; if (b === a || !b.alive) continue;
    const dx = b.x - x, dy = b.y - y, d2 = dx * dx + dy * dy; if (d2 > R2) continue;
    looked++;
    // (the river: an animal on the far bank is out of reach unless one of the two is in a ford)
    if (a.bank !== b.bank && a.bank !== 2 && b.bank !== 2 && !a.flies) continue;
    const d = Math.sqrt(d2);
    if (b.lin === a.lin) {
      const fam = !ownSp || b.form === a.form;   // (round fourteen: one of its own species)
      if (joinOn && fam && d >= HERD_R && b.grow >= 0.5 && d < kinD && kinOk(a, b, T.maleJoin > 0)) { kinD = d; kinB = b; }   // (round twenty: the nearest of its own beyond its company)
      if (b === myL) { if (d < HERD_R) seeL = true; else if (joinOn) { if (T.femaleLead >= 1) { kinD = -1; kinB = b; } else if (d * (1 - T.femaleLead) < kinD) { kinD = d * (1 - T.femaleLead); kinB = b; } } }   // (round twenty-four: its leader seen far off is where its pack is; round twenty-six: as a dial, she counts as that much nearer)
      if (myPk26 !== null && fam && b.grow >= 0.5 && (b.ground !== null ? b.ground : b.grp) === myPk26) { pmN++; pmSX += b.x; pmSY += b.y; if (d < HERD_R * 0.5) pmNear++;   // (round twenty-six)
        if (shN > 0 && d < SHOW_R && b.grow >= 0.6 && b.state !== FLEE) { shM++; if (b.why === WHY_PACK_SHOW && b.state === FIGHT && b.shOf !== null && b.shOf.alive) shJoin = b.shOf; } }
      if (myPk !== null && fam && d < ptD && d < PT_R && b.grow >= 1 && (b.ground !== null ? b.ground : b.grp) === myPk && packBusy(b)) { ptD = d; ptB = b; }   // (round twenty-five)
      if (d < HERD_R) {
        compN++; cx += b.x; cy += b.y;
        if (fam) { herdN++; hx += b.x; hy += b.y; if (b.grow >= 0.6 && b.state !== FLEE) packN++;
          if (herds && tick - b.leadT < DS(24) && b.leadS > leadS) { lead = b; leadS = b.leadS; } }   // (a herd mate with more standing has just set off for new ground)
        if (d < nearD) { nearD = d; nearX = b.x; nearY = b.y; }
        if (spreadOn && fam && b.grow >= 1 && b.momRef !== a && a.momRef !== b) { crN++; crX += b.x; crY += b.y; if (d < s1D) { s2 = s1; s2D = s1D; s1 = b; s1D = d; } else if (d < s2D) { s2 = b; s2D = d; } }
        // (a herd mate running from a hunter IT has noticed, and that hunter not far from here either: one that is
        // only running because others ran does not count, or a herd would stampede for ever)
        if (herds && b.state === FLEE && b.why === 6 && b.threat !== null && b.threat.alive && d < 30 + 100 * g[G.herding] && Math.abs(b.threat.x - x) + Math.abs(b.threat.y - y) < 320 && !(a.tm !== null && a.tm.food && (a.eats & B_MEAT) !== 0 && (b.threat.eats & B_MEAT) === 0) /* (nor carried off its meal by one that runs from a plant eater, below) */) runner = b;
        if (herds && d < 70 && tick - b.hitAt < ST(8) && b.hitBy !== null && b.hitBy.alive && b.hitBy.lin !== a.lin && b.hitBy.state !== FLEE) defend = b.hitBy;
      }
      if (momY && b.momRef === a) { yx += b.x; yy += b.y; yn++; }
      if (momS && (b.momRef === a || (b.mom === a.id && b.grow < 0.5)) && d < 150 && nYg < YG.length) YG[nYg++] = b;
      if (sizeOn && b.grow >= 1 && d < 60 && b.state !== FLEE) { if (nSm < SM.length) SM[nSm++] = b; if (b.why === WHY_STAND && b.threat !== null && b.threat.alive && sizeUp(sim, b, b.threat, true) >= T.sizeBar) standMate = b; }
      if (!fam) continue;   // (round fourteen: mates, rivals, partners and foster mothers only of its own species)
      if (memMates && b.sex !== a.sex && b.grow >= 1 && d < see + nose) { mN++; mX += b.x; mY += b.y; }
      if (gwMale && b.sex === 1 && b.grow >= 1 && b.gravid === 0 && b.nest === null && b.energy > T.breedReserve * b.eMax && d < see + nose) femNear = true;
      // (round twenty-one, "A pack takes in a lone male too": a male taken into a pack fathers no young while its leader lives, with her or any female;
      // measured on main, the pack males born in a ground fathered none of 45 clutches on two islands over six years, but a male taken in would have, as an outsider)
      if (ready && b.sex === 0 && b.grow >= 1 && b.state !== FLEE && b.energy > 0.3 * b.eMax && d < see + nose && !(b === a.nwRef && tick < a.nwUntil) && !(lfOn ? heldFrom(sim, b, a) : heldBack(T, b))) {
        // (mates chosen partly by display, and she prefers one whose genes are near her own: groups that have begun to
        // drift apart mix less and less, until the lab counts them as two species)
        const s = b.show + 0.5 * rng.next() + 0.3 * b.energy / b.eMax - d / 300 - 0.5 * distance(a.g, b.g) / sim.S.genetics.splitDistance;
        if (s > mateS) { mateS = s; mate = b; }
      }
      // (CONTESTS FOR MATES: a female he can see is going to another male near him; he challenges that male, if he
      // reckons at a glance he could win)
      if (wooed && b.sex === 1 && b.state === COURT && b.target !== null && b.target !== a && b.target !== a.partner && b.target.alive && b.target.grow >= 1 && d < see && Math.hypot(b.target.x - x, b.target.y - y) < 120 && power(a) >= power(b.target) * (1 - gapOf(sim, a))) { woo = b.target; }
      // (two grown males without ground pair up when they meet)
      if (wantPal && b.landless && b.partner === null && b.sex === 0 && b.grow >= 1 && d < see && d < palD) { palB = b; palD = d; }
      // (a young one of the group that has lost its mother: the nearest grown female of the group takes it on)
      if (wantFoster && b.sex === 1 && b.grow >= 1 && b.grp === a.grp && d < fosterD) { foster = b; fosterD = d; }
      // (THE GROUND IS HELD BY MALES: a male holding a ground drives off a grown male of his kind that is on it, unless
      // it is his partner or is nearer the middle of its own ground than of his)
      if (groundsOn) {
        const gd = a.ground;
        // (round twenty-one, "A pack takes in a lone male too": a lone male keeping with his pack, to be taken in, is let be)
        if (gd !== null && b.sex === 0 && b.grow >= 1 && b !== a.partner && d < rivalD && !(b.grp === gd && packMale(sim, b)) && !(b === a.nwRef && tick < a.nwUntil) && !lettingGo(a, b, tick) && !(T.maleJoin > 0 && b.withG === gd && b.grp === null && b.ground === null)) {
          const dIn = Math.hypot(b.x - gd.x, b.y - gd.y);
          if (dIn < gd.r && Math.hypot(x - gd.x, y - gd.y) < gd.r * 1.2 && (b.ground === null || Math.hypot(b.x - b.ground.x, b.y - b.ground.y) > dIn)) { rival = b; rivalD = d; }
        }
      }
      // (the old rule: a rival is a grown animal of its own sex from another home range, on its ground)
      else if (adult && g[G.territory] > 0.3 && b.grow >= 1 && b.sex === a.sex && d < rivalD && d < 30 + 150 * g[G.territory]) {
        const hd = Math.abs(b.homeX - a.homeX) + Math.abs(b.homeY - a.homeY), own = Math.abs(x - a.homeX) + Math.abs(y - a.homeY);
        if (hd > 160 && own < 60 + 260 * g[G.territory]) { rival = b; rivalD = d; }
      }
      continue;
    }
    // (Mathozoic Island: two that trust the same people are nothing to each other, neither food nor danger, once they have got used to it: hunters.js)
    if (a.tm !== null && b.tm !== null && a.tm.tame && b.tm.tame && tick - Math.max(a.tm.since, b.tm.since) > OURS) continue;
    // (and a hunter with people's meat before it is not driven from it by a plant eater that only stands about)
    if (a.tm !== null && a.tm.food && (a.eats & B_MEAT) !== 0 && (b.eats & B_MEAT) === 0 && b.target !== a && d > (a.len + b.len) / 2 + 2) continue;
    // (round twenty-six, "A pack makes a show at a fed mid hunter": a hunter giving way to a raptor pack's show is no danger to a raptor; a hunter counts the raptors making a show at it)
    // (nor, for an eighth of a day after, one that gave way, unless it is after this raptor: it has been seen off and keeps from them)
    if (T.packShow > 0 && a.k === RAPTOR_K && ((b.why === WHY_GAVE_PACK && b.state === FLEE) || (b.sgWin && tick - b.sgT < SHOW_NO && b.target !== a))) continue;
    if (gpOn && b.k === RAPTOR_K && b.state === FIGHT && b.why === WHY_PACK_SHOW && b.shOf === a && d < SHOW_R + a.reachD) { gpN++; if (d < gpD) { gpD = d; gpB = b; } if (d < a.reachD + b.reachD + SHOW_GAP + 10) gpNear++; }
    // (the pack it faces: every grown raptor about it that is not running, the ones standing back as well as the ones making the show)
    if (gpOn && b.k === RAPTOR_K && b.grow >= 0.6 && b.state !== FLEE && d < SHOW_R + a.reachD) gpM++;
    // does it notice the other animal at all? (seen, less in forest and when it lies still; heard if it moves; smelt close by)
    const vis = b.seen * (coverOn ? hideAt(sim, b, b.cell) : 1) * stillOf(T, b);
    // (round four: a hunter on a hunt keeps its eyes on the one it is after. Round three's packs noticed a grown duck-bill by the sound
    // of it walking 250 m off, set out, and gave up a few seconds later when it stood still and they no longer noticed it: a raptor
    // pack began 30 hunts a day that lasted 5 to 7 seconds each)
    // (round ten, "Small bodies are hard to find": a small body is smelt, heard and come upon from nearer (findK); and "Run for cover": the
    // hunter loses a quarry that lies low in cover beyond the distance it would find it from)
    // (round nineteen, "Duck-bills wary of hunters" and "Fishers wary of hunters": so too a duck-bill or a fisher a grown hunter, from (1 + the number) times as far)
    const nk = waryR > 1 && b.k === MID_K && b.grow > 0.5 ? waryR : 1, dn = d / (waryN > 0 && (b.eats & B_MEAT) !== 0 && b.grow > 0.5 ? nk * (1 + waryN) : nk);
    if (!(dn < see * vis || (roused && b === a.rouser) || (alarmOn && b === a.alarmBy) || (hunting && b === prevT && T.preyChoice > 0 && !lowNow(T, b)) || (b.v > 0.19 && dn < hear * (0.4 + 0.6 * b.v / b.vtop) * b.findK) || dn < nose * 0.6 * b.findK || d < 6 + 12 * b.findK)) {
      if (hunting && b === prevT && lowNow(T, b)) sim.tally[a.k].lostHidden++;
      continue; }
    if (PB && (b.eats & B_MEAT) === 0) PROBE.saw(a, b, d, packK, bigOn, canHunt);
    if (shN > 0 && (b.eats & B_PREY) !== 0 && b.k !== a.k && b.grow > 0.5 && b.m > a.m && d < SHOW_SEE) { if (showHunter(sim, b)) { const v = 1 / (d + 10); if (v > shV) { shV = v; shB = b; } } }   // (round twenty-six: a bigger hunter it could make a show at)
    // (round twenty-one, "Starving raptors go to the last herd with young": where and when it last saw a herd with a young, very old, hurt or sick one)
    // (a plant eater's herd: not a fisher's, which edgeTarget counts as it eats no meat)
    // (only one it would weigh as ordinary prey with the pack it has: measured, most walks went to young long-necks, too strong for a raptor ever to
    // weigh as prey, and on arrival the rest found grown plate-backs that stand and fight, weighed only as one to bring down (takeDown, below))
    if (ehOn && (b.eats & (B_MEAT | B_FISH)) === 0 && edgeTarget(sim, a, b) && (b.compN > 0 || b.momRef !== null) && T.wound * a.strike / b.tough * packK > 0.015
      && !(T.takeDown > 0 && b.adult > a.adult * 4 && b.g[G.boldness] > 0.5 && ((flankK > 0 && b.grow >= 1) || (bigOn && b.m > a.m * BIG_X)))) { a.ehX = b.x; a.ehY = b.y; a.ehT = tick; a.ehK = b.k; }
    // (round twenty-two, "Starving raptors follow the herd": following a herd that moved on, the nearest of that kind it sees)
    if (ehOn && b.k === a.ehK && tick < a.efUntil && (a.efT !== tick || Math.abs(b.x - x) + Math.abs(b.y - y) < Math.abs(a.efX - x) + Math.abs(a.efY - y))) { a.efX = b.x; a.efY = b.y; a.efT = tick; }
    if (hmOn && (b.eats & B_MEAT) === 0 && d < peD) { peD = d; peB = b; }
    if (smallPE && (b.eats & B_MEAT) === 0 && b.grow >= 1 && b.adult > 3000 && b.g[G.boldness] > 0.5 && d < gD) { gD = d; gB = b; }
    const itsHit = T.wound * b.strike / a.tough, myHit = T.wound * a.strike / b.tough, wkB = rw > 0 && (b.eats & B_MEAT) !== 0 ? huntWeigh(sim, b, rw) : 1;
    // (round twelve, "Give way to a stronger hunter": a hunter walks round a stronger hunter of another kind that is not after it, outside
    // the distance that one would turn on it from, and so never walks into its warning show on the way to food or water)
    if (T.giveWay > 0 && (a.eats & B_PREY) !== 0 && (b.eats & B_PREY) !== 0 && b.k !== a.k && b.grow >= 1 && b.health * itsHit * T.giveWay > a.health * myHit && !(b.target === a && (b.state === STALK || b.state === CHASE))) {
      const r = TURN_AT + b.reachD + a.reachD + 6; if (d < r + a.v * 8 && d < shunD) { shunD = d; a.shun = b; a.shunR = r; } addDanger(b.x, b.y, r, wkB); if (nSh < SH.length) { SHK[nSh] = wkB; SH[nSh++] = b; } if (PB) PROBE.danger(a, b, d, 1, r, wkB); }
    // a danger to it: a meat eater that could really hurt it
    if (sizeOn && (b.eats & B_MEAT) !== 0 && b.grow > 0.5 && nHn < HN.length) HN[nHn++] = b;
    if ((b.eats & B_MEAT) !== 0 && T.wound * b.strike / myTough * (b.herdN > 1 ? 2 : 1) > 0.035 && b.m > a.m * 0.02 && b.grow > 0.15) {
      // (round ten, "Run for cover": a small animal that would hide takes a hunter after any one of its group as after it (it cannot tell
      // which), and so too one coming its way)
      const after = !(b.role !== 0 && lurking(b)) && ((b.target === a && (b.state === CHASE || b.state === STALK || b.state === FIGHT)) || (momS && b.target !== null && (b.target.momRef === a || (b.target.mom === a.id && b.target.grow < 0.5)) && (b.state === CHASE || b.state === STALK))
        || (hideMe && ((b.target !== null && b.target.lin === a.lin && (b.state === CHASE || b.state === STALK)) || comingAt(b, a, d)))), always = T.dangerAlways > 0;   // (round twenty-six: a raptor of a pack waiting its part in a drive, wide of the herd, is not seen as after it)
      let alert = (50 + 210 * g[G.caution]) * (1 - 0.4 * g[G.boldness]) * (after ? 1.5 : (b.state === REST || b.state === FEED) && !always ? 0.45 : 1) * (tick < a.wary ? 1.35 : 1);
      // (round twenty-one, "Mid hunters keep from tyrants about to hunt": a bigger hunter of another kind, half grown or more (a third of the tyrants
      // that killed mid hunters were not yet grown), it keeps clear of from up to
      // (1 + MID_FAR x the number) times as far, the sooner that one will hunt the farther, and notices it as a danger from at least that far)
      const mk = mkN > 0 && b.k !== a.k && (b.eats & B_PREY) !== 0 && b.m > a.m && b.grow > 0.5 ? soonHunt(sim, b) : 0, mkF = 1 + MID_FAR * mkN * mk;
      // (round twenty-two: a bigger hunter of another kind it weighs at a body: how soon it will hunt, and whether it walks or runs this way (1, 2))
      if (dN > 0 && b.k !== a.k && (b.eats & B_PREY) !== 0 && b.m > a.m && b.grow > 0.5 && d < 2.5 * DR_FAR && nDr < DRB.length) {   // (any it sees within 400 m: the risk is weighed at the body)
      DRB[nDr] = b; DRS[nDr] = soonHunt(sim, b); DRC[nDr] = comingAt(b, a, d) ? (b.v > 1.2 * b.walk * b.slow ? 2 : 1) : 0; nDr++; }
      if (mk > 0) alert = Math.max(alert, TURN_AT * (2 + 3 * g[G.caution]) * (1 - 0.5 * K) * mkF * 1.25);
      // (round twelve, "Small kinds are more cautious": they notice a hunter as a danger from farther off; "Small kinds avoid raptors": a raptor
      // farther still, and it remembers where it saw one (for two days), to feed and look for bodies away from there)
      if (smallA) { alert *= 1 + 0.5 * T.smallWary; if (T.shunRaptors > 0 && b.k === RAPTOR_K && b.grow > 0.5) { alert *= 1 + 0.5 * T.shunRaptors; if (d < alert && (tick - a.rT > TPD / 8 || d < Math.hypot(a.rX - x, a.rY - y))) { a.rX = b.x; a.rY = b.y; a.rT = tick; }
        if (d < alert && d < rapND) { rapND = d; rapNV = b.vtop * b.slow; a.rV = rapNV; } } }   // (round eighteen: the nearest raptor it notices, and how fast it can run)
      // (round seventeen, "Raptors wary of mid hunters": from farther off, and it remembers for a day where it saw the nearest, to leave bodies there be)
      if (nk > 1) { alert *= nk; if (d < alert && (tick - a.rT > TPD / 8 || d < Math.hypot(a.rX - x, a.rY - y))) { a.rX = b.x; a.rY = b.y; a.rT = tick; a.rK = wkB; } }
      // (round nineteen, "... wary of hunters", the game's maker's choice for the duck-bills and fishers: "they notice hunters from farther off and
      // move away". It notices a grown hunter from (1 + the number) times as far off as it would take it for a danger (or as WARY_MIN, if more; as far
      // as it can see or hear), and weighs it by how near it is, the nearer the more, a hunter on a hunt half as much again)
      if (waryN > 0 && b.grow > 0.5) { const far = Math.min(R, Math.max(alert, WARY_MIN) * (1 + waryN)); if (d < far) { const hw = T.waryWeigh > 0 ? huntWeigh(sim, b, T.waryWeigh, true) : 1, wv = (1 - d / far) * (after || b.state === STALK || b.state === CHASE ? 1.5 : 1) * hw; if (hw > wyK) wyK = hw; wyS += wv; wyX += wv * b.x; wyY += wv * b.y; if (d < wyND) { wyND = d; wyNA = alert; } } }
      if (d < alert) {
        if (PB) PROBE.danger(a, b, d, 0, always && !after && b.state !== STALK && b.state !== CHASE ? TURN_AT * (2 + 3 * g[G.caution]) * (1 - 0.5 * K) * nk * 1.5 : TURN_AT * 3, wkB);
        if (!hunter && (b.eats & B_MEAT) !== 0 && sawH === null) sawH = b;
        // (DANGER WHATEVER IT IS DOING, with the switch on: one that is not hunting is kept clear of, not run from; it walks
        // round it at a distance, and only moves off if it finds itself inside that)
        if (always && !after && b.state !== STALK && b.state !== CHASE) {
          const clear = TURN_AT * (2 + 3 * g[G.caution]) * (1 - 0.5 * K) * nk * mkF;
          addDanger(b.x, b.y, clear * 1.5, wkB);
          if (d < clear + a.v * 8 && d < shunD) { shunD = d; a.shun = b; a.shunR = clear; }
          if (d < clear) { const u = 0.3 + 0.5 * (1 - d / clear); if (u > threatU) { threatU = u; threat = b; threatD = d; keepClear = true; keepR = clear; mkB = b; mkW = mk; } }
        } else { const u = (1 - d / alert) * (0.55 + 0.8 * g[G.caution]) + (after ? 0.45 : 0.2); if (u > threatU) { threatU = u; threat = b; threatD = d; keepClear = false; } addDanger(b.x, b.y, TURN_AT * 3); }
      }
    }
    // (and so is anything that has turned on it to fight, whatever it eats: it keeps out of its reach)
    // (unless it is the stronger of the two: then it stands its ground, and if the other strikes it, it strikes back.
    // That is what a fierce defence of young costs: a parent that turns on a hunter stronger than itself gets hurt)
    else if (b.state === FIGHT && b.target === a && itsHit > 0.03 && d < 70 && b.why !== WHY_PACK_SHOW) { if (a.health * a.strike / b.tough <= 1.3 * b.health * b.strike / a.tough) { const u = 0.5 + 0.5 * (1 - d / 70) + (itsHit > myHit ? 0.3 : 0); if (u > threatU) { threatU = u; threat = b; threatD = d; turned = true; keepClear = false; } addDanger(b.x, b.y, 50); if (PB) PROBE.danger(a, b, d, 2, 50); }
      // (WARN BEFORE STRIKING: one being warned off keeps clear of the show even if it is the stronger, unless it is hunting it)
      else if (T.warnFirst > 0 && b.warnOf === a && b !== prevT) { const r = b.reachD + a.reachD + 10; addDanger(b.x, b.y, r * 2); if (PB) PROBE.danger(a, b, d, 3, r * 2); if (d < r + a.v * 8 && d < shunD) { shunD = d; a.shun = b; a.shunR = r; } if (d < r) { const u = 0.35; if (u > threatU) { threatU = u; threat = b; threatD = d; keepClear = true; keepR = r; } } } }
    // (and it gives a WIDE BERTH to any armed animal that would stand its ground and get the better of it, grown or
    // not, unless that is what it is hunting. Such an animal turns on whatever comes within TURN_AT of it. How much
    // farther off than that an animal keeps is its own to inherit: its Caution widens the berth, its Boldness narrows
    // it, from no margin at all up to `berth` times that distance. The timid lose the carcass that lies beside a
    // horned herd; the bold are gored. It walks round such an animal where it can (see goTo), and starts to swing
    // wide as far ahead as it will walk before it next looks about)
    // (KEEP NEAR THE THREE-HORNS, round seven: a smaller plant eater that keeps by them does not give a plant eater that is not
    // fighting a wide berth: the three-horns stand against hunters, not against it)
    // (nor does any plant eater to a TAME one that goes about with a person (tame.js): with your own Triceratops coming along behind you a small one ran from the berries in your hand, in eleven herds of fourteen)
    else if (T.berth > 0 && b !== prevT && !(b.tm !== null && b.tm.tame && b.state !== FIGHT && ((a.eats | b.eats) & B_MEAT) === 0) && itsHit > 0.08 && itsHit > myHit * 1.3 && b.g[G.boldness] > 0.5 && !(smallPE && T.mingle > 0 && (b.eats & B_MEAT) === 0 && b.state !== FIGHT) && (b.grow >= 1 || b.m > a.m * 2)) {
      const berth = TURN_AT * (1 + (T.berth - 1) * g[G.caution] * (1 - 0.4 * g[G.boldness]) * (1 - 0.7 * K)), ahead = a.v * 8;
      if (d < berth + ahead && d < shunD) { shunD = d; a.shun = b; a.shunR = berth; }
      if (d < berth) { const u = 0.25 + 0.4 * (1 - d / berth); if (u > threatU) { threatU = u; threat = b; threatD = d; turned = true; keepClear = false; } }
      addDanger(b.x, b.y, berth * 1.5); if (PB) PROBE.danger(a, b, d, 4, berth * 1.5);
    }
    // (A PACK MAY TAKE DOWN A BIG HUNTER, with its number above 0: a hunter of another kind more than four times its weight is
    // never ordinary prey; a pack hunter weighs taking down the one it could bring down soonest, after it has looked about)
    // (round seven, Packs attack from the sides with Blows by angle: a big armed plant eater on its own is weighed the same way)
    // (round four, "Easiest worth having": a plant eater twenty times its weight that would stand and fight (a grown three-horn, for a
    // raptor) is weighed the same way by a pack, never as ordinary prey: see below)
    if (T.takeDown > 0 && b.k !== a.k && b.adult > a.adult * 4 && ((b.eats & B_MEAT) !== 0 || (flankK > 0 && b.grow >= 1 && b.g[G.boldness] > 0.5) || (bigOn && b.m > a.m * BIG_X && b.g[G.boldness] > 0.5))) {
      // (round twelve, "Small kinds more cautious": a small kind's pack never sets out to bring down a big hunter (from the fight record: little
      // scavengers' packs went after raptors, and 39 of 638 scavengers raptors killed died so))
      if (canHunt && !nwHunt && herds && g[G.herding] > 0.4 && b.grow > 0.15 && !(smallA && T.smallWary > 0 && (b.eats & B_PREY) !== 0)) { const steps = b.health / (myHit + 1e-9) * (b === prevT && hunting ? 0.5 : 1); if (steps < tdS) { tdS = steps; tdB = b; } }
    }
    // prey for it: can it catch it, can it bring it down, will it get hurt, is it worth it
    else if (canHunt && myHit * (psN > 0 ? Math.max(packK, pkTop) : packK) > 0.015 && b.m > a.m * 0.004 && !(b === a.nwRef && tick < a.nwUntil) && !nwHunt && !(nwOn && Math.abs(b.x - a.noWayX) + Math.abs(b.y - a.noWayY) < 40) && !(b.inW > 0 && outOfDepth(w, a, b))) {
      // (round twelve, Give way: a grown hunter of another kind fights back whatever its boldness (from the fight record: 26 grown mid
      // hunters in 18 runs, most of them hurt, went after a timid grown tyrant four to six times their weight as prey that would not
      // fight, and the tyrant struck first every time), so it is weighed as one that fights)
      const fights = (b.grow > 0.6 || b.m > a.m * 0.5) && (b.g[G.boldness] > 0.45 || (T.giveWay > 0 && (b.eats & B_PREY) !== 0 && (a.eats & B_PREY) !== 0 && b.k !== a.k)) && itsHit > 0.03;
      const vMe = a.vtop * a.slow, vIt = b.vtop * b.slow * (coverOn ? 1 - (b.forestK - a.forestK) * w.forest[b.cell] * 0.5 : 1);
      let catchP = 0.5 + 6 * (vMe - vIt) / (vMe + vIt) + 0.3 * (a.windSecs * a.wind - b.windSecs * b.wind) / (a.windSecs + b.windSecs) + (b.state === REST ? 0.4 : b.state === DRINK ? 0.2 : 0) - 0.3 * d / R;
      if (fights && catchP < 0.7) catchP = 0.7; if (catchP > 1) catchP = 1; if (catchP < 0) catchP = 0;
      // (WAITING IN AMBUSH, round seven: prey that walks in on a hunter lying in wait is taken by surprise)
      if (ambushing && b.state !== FLEE && b.threat !== a) { catchP += 0.3 * T.ambush; if (catchP > 1) catchP = 1; }
      // (the weak are easier: a hurt animal goes down sooner and hits back less; young beside a mother who could hurt it are a risk)
      // (round twenty-six, "A pack sizes up prey by the mates hunting it": the pack mates hunting this one with it (or gathered with it for it), each in full)
      const nOn = psN > 0 ? onIt(b) : 0, pk = psN > 0 ? packK + psN * (1 + nOn - packK) : packK;
      const hp = b.health < 0.25 ? 0.25 : b.health; let kill = Math.min(1, myHit * pk * 5 / hp);
      // (PACKS ATTACK FROM THE SIDES, with Blows by angle, round seven: a pack counts on its blows landing on the flanks)
      if (flankK > 0) kill = Math.min(1, kill * (1 + flankK));
      // (round four, "Easiest worth having": one that stands and fights turns its guarded front (a grown dome-head's dome, a three-horn's
      // frill) to whatever comes at it, so the blows land there: staged, five starving raptors went for a lone grown dome-head and lost
      // nearly two of their number for one kill in ten. The hunter now counts the guard in how easily it could bring the animal down)
      else if (choose && fights && b.frontK < 1) kill *= b.frontK;
      // (round four, "Easiest worth having": a hunter quick enough to step out of a big plant eater's blows counts on it when it weighs the danger)
      let risk = fights ? Math.min(1.5, itsHit * (choose ? 1 - dodgeP(T, a, b) : 1) * 5 / pk * hp) : 0;
      // (round eight: a mother standing guard over it, in her care or not, is weighed the same way)
      const mom = b.momRef !== null ? b.momRef : (T.standBy > 0 || T.sizeUp > 0) && b.guardBy !== null && b.guardBy.alive && tick - b.guardT < ST(8) ? b.guardBy : null;
      // (round eight, "Mothers size up the hunter": a hunter sizes up a mother standing guard, with those standing beside her)
      if (T.sizeUp > 0 && mom !== null && mom.alive && mom.why === WHY_STAND && tick - b.guardT < ST(8) && Math.abs(mom.x - b.x) + Math.abs(mom.y - b.y) < 70) risk += Math.min(1.5, T.wound * mom.sideStrike / a.tough * 5 / pk);
      else if (mom !== null && mom.alive && Math.abs(mom.x - b.x) + Math.abs(mom.y - b.y) < 70) risk += Math.min(1.5, T.wound * mom.strike / a.tough * 5 / pk) * (0.1 + 1.3 * mom.g[G.defence]) * (T.standBy > 0 && mom.state === FIGHT && mom.why === WHY_STAND ? 1 + T.standBy : 1);
      // (and so is a bold, armed herd around it: the more of them, the worse the odds)
      if (herds && b.compN > 0 && b.g[G.boldness] > 0.45) risk += Math.min(1.2, b.compN * 0.12) * Math.min(1, T.wound * b.strike * Math.pow(b.adult / b.m, 0.67) / a.tough * 5 / pk) * b.g[G.boldness];
      if (flankK > 0) risk *= 1 - 0.4 * T.packFlank;
      // (is it a meal worth the chase: for a pack, one that feeds the pack)
      const meal = Math.min(1, b.m * T.meatShare * T.meatValue * PLANT_KCAL / ((a.eMax * 0.5 + PLANT_KCAL) * (herds && g[G.herding] > 0.4 ? 1 + Math.min(5, a.herdN) * 0.6 : 1)));
      // (round ten, "A meal worth the chase": the third of a meal any sure catch counted for, however small, only for prey that fills
      // "A meal worth the chase" of what it and its pack mates would eat; less for less)
      const worthK = T.mealOK > 0 && meal < T.mealOK ? meal / T.mealOK : 1;
      let s = catchP * kill * (0.35 * worthK + 0.65 * meal) - risk * (1.3 - 0.6 * g[G.boldness] + T.preyTaste * g[G.safePrey]) * (1 - 0.5 * K) + (rng.next() - 0.5) * 0.35 * (1 - g[G.intelligence]);
      // (round twelve, A TASTE FOR SAFE PREY, an inherited gene (the game's maker: "Maybe preferences for certain groups of food needs to be in
      // dino genetics"): prey that could hurt it counts against the hunt that much more, by its "Taste for safe prey" gene times the cost
      // table's "Taste for safe prey"; young take it from their parents with a small change, as every gene. Above, in the risk's weight)
      // (round ten, "Not the same one again soon": one that stood its ground and that it backed off from lately, unless it is hungry)
      if (T.backOff > 0 && b === a.boffRef) { const left = 1 - (tick - a.boffT) / (T.backOff * TPD); if (left > 0) s -= 1.5 * left * (1 - Math.max(0, Math.min(1, (hunger - 0.2) / 0.6))); }
      // (what it has learned: shy of a kind that hurt it, keener on a kind it has killed)
      if (b.lin === a.shyOf && tick < a.shyUntil) s -= 0.4; if (b.lin === a.likes) s += 0.1 * g[G.intelligence];
      if (b === prevT && hunting) s += d < 110 ? 0.4 : 0.2;   // (it sticks with the one it is after)
      // (round twenty-one, "Starving raptors go to the last herd with young": the young or weak one of the herd it walked to is the one it came for, as one it is
      // after: measured, the walks were short (a median 90 to 130 m, the herd in sight) and the raptors, once there, weighed it as they had from where they were, and tried none)
      if (ehGo && edgeTarget(sim, a, b) && (b.eats & (B_MEAT | B_FISH)) === 0) s += 0.4;
      // (ROUND TWENTY, STARVING RAPTORS TRY THE YOUNG AT A HERD'S EDGE, the game's maker's choice: "A starving raptor tries a young or weak one at the
      // edge of a herd, even alone (it can get hurt)". Measured on main (rigs/ecosystem-rt20 herds20.mjs): hungry raptors weighing a young or weak big
      // plant eater nearly always found it not worth it, its mother or herd close by counting against it. A starving one now takes that risk the
      // more the hungrier it is, and the more readily the farther the one it weighs is from its herd mates. The fight itself is as ever: the herd's
      // grown ones defend it as they do)
      if (starveK > 0 && edgeTarget(sim, a, b)) { const edgeK = b.nearD < 0 ? 1 : smooth01((b.nearD - 5) / 35); s += starveK * Math.min(1, edgeN) * (risk * (1.3 - 0.6 * g[G.boldness] + T.preyTaste * g[G.safePrey]) * (1 - 0.5 * K) + 0.5 * (0.5 + 0.5 * edgeK)); }
      // (round twenty-six, "A pack cuts one out of a herd": once the herd runs, one of it apart from its herd mates (falling behind or running the wrong way), the farther apart the more)
      if (cutK > 0 && b.lin === cutP.lin && Math.abs(b.x - cutP.x) + Math.abs(b.y - cutP.y) < CUT_NEAR) s += cutK * CUT_BONUS * (b.nearD < 0 ? 1 : smooth01((b.nearD - 15) / 35));
      // (round twenty-six, "The pack gathers before it starts": prey it would leave now, but would take with the pack mates in hearing that would come to its call)
      if (gaOn && s <= gaBar && !(b === a.gaNo && tick - a.gaNoT < GA_NO) && nFree > 0 && !(choose && (b.eats & B_MEAT) === 0 && b.m > a.m * BIG_X && b.grow >= 1 && tick - b.born <= 0.75 * b.lifeSteps)) {
        const pkP = packK + psN * (1 + nOn + nFree - packK); let k2 = Math.min(1, myHit * pkP * 5 / hp); if (flankK > 0) k2 = Math.min(1, k2 * (1 + flankK)); else if (choose && fights && b.frontK < 1) k2 *= b.frontK;
        const sP = s + catchP * (k2 - kill) * (0.35 * worthK + 0.65 * meal) - risk * (pk / pkP - 1) * (1.3 - 0.6 * g[G.boldness] + T.preyTaste * g[G.safePrey]) * (1 - 0.5 * K);
        if (pkP > pk && sP > gaBar && sP > gaS) { gaS = sP; gaB = b; } }
      if (PB) PROBE.prey(a, b, d, catchP, kill, meal, risk, (1.3 - 0.6 * g[G.boldness] + T.preyTaste * g[G.safePrey]) * (1 - 0.5 * K), s, choose && (b.eats & B_MEAT) === 0 && b.m > a.m * BIG_X && b.grow >= 1 && tick - b.born <= 0.75 * b.lifeSteps ? 1 : T.hardLast > 0 && fights && b.grow >= 1 && catchP * kill * Math.max(0, 1 - risk) < T.hardLast ? 2 : 0, packK);
      // (round four, "Easiest worth having", found by watching: a raptor pack ran down grown duck-bill females forty times its weight on
      // seed 2004 and the island's duck-bills were gone by year 5. A grown plant eater twenty times its weight, not yet old, that runs
      // rather than fights is weighed apart, and taken only as a lone giant is: nothing easier worth having in reach, and the hunter
      // past "A lone giant when this hungry". Its young and its old are weighed as ever)
      if (choose && (b.eats & B_MEAT) === 0 && b.m > a.m * BIG_X && b.grow >= 1 && tick - b.born <= 0.75 * b.lifeSteps) { if (s > gS) { gS = s; gPrey = b; gEV = catchP * kill * meal; } }
      else {
      const sureP = catchP * kill * Math.max(0, 1 - risk);
      // (round ten, "Hard prey last": a grown animal that would stand and fight and that it is unlikely to bring down unhurt is set apart,
      // and taken only when nothing easier worth having is in reach)
      if (T.hardLast > 0 && fights && b.grow >= 1 && sureP < T.hardLast) { if (s > hS) { hS = s; hPrey = b; hEV = catchP * kill * meal; hSure = sureP; } }
      else {
      if (mingleOn) { if (nC < 6) { CB[nC] = b; CS[nC] = s; CE[nC] = catchP * kill * meal; CP[nC] = sureP; nC++; } else { let lo = 0; for (let i = 1; i < 6; i++) if (CS[i] < CS[lo]) lo = i; if (s > CS[lo]) { CB[lo] = b; CS[lo] = s; CE[lo] = catchP * kill * meal; CP[lo] = sureP; } } }
      if (s > preyS) { preyS = s; prey = b; preyEV = catchP * kill * meal; preySure = sureP; } } }
    }
    }
  }
  thinkWeigh(sim, a, T, g, w, tick, Bal, rng, gr, asleep, light, adult, herds, see, hear, nose, rk, e, hunger, PB, st, hunting, prevT, prevFood, K, ehGo,
    ehTired, hunter, canHunt, fullK, smallA, ready, herd0, packK, R, waryN, R2, x, y, coverOn, groundsOn, myS, lead, keepClear, keepR, tdB, packN,
    gPrey, gS, gEV, hPrey, hS, hEV, hSure, nwHunt, turned, threat, threatD, threatU, prey, preyS, mate, herdN, hx, hy, runner, rival, rivalD, defend,
    nearD, nearX, nearY, ownSp, compN, cx, cy, bx0, bx1, by0, by1, wantFoster, palB, foster, woo, hmOn, smallPE, peB, gB, gD, femNear, sawH, flankK,
    momY, yx, yy, yn, mingleOn, nC, bigOn, memMates, mN, mX, mY, momS, standMate, hideMe, waryR, joinOn, kinB, pkN, ptB, ptD, myL, seeL, fbN, shN,
    myPk26, pmN, pmSX, pmSY, pmNear, shM, shJoin, shB, gpOn, gpN, gpB, gpD, gpNear, gpM, gaB, starveK, rw, mkN, mkB, mkW, dN, wyS, wyX, wyY, wyND,
    wyNA, wyK, spreadOn, rapND, rapNV, s1, s2, crN, crX, crY);
}
// (round twenty-seven: one look is one long piece of thinking in four parts, each handing what it has noted on to the next. As one function it was too
// long for the browser to make quick code of (it gives up past a certain length), and ran several times slower for it. Nothing in it changed.
// Second part: the prey and the takedown weighed, what it remembers of what it saw, the bodies and nests it can smell or see)
function thinkWeigh(sim, a, T, g, w, tick, Bal, rng, gr, asleep, light, adult, herds, see, hear, nose, rk, e, hunger, PB, st, hunting, prevT, prevFood, K, ehGo,
  ehTired, hunter, canHunt, fullK, smallA, ready, herd0, packK, R, waryN, R2, x, y, coverOn, groundsOn, myS, lead, keepClear, keepR, tdB, packN,
  gPrey, gS, gEV, hPrey, hS, hEV, hSure, nwHunt, turned, threat, threatD, threatU, prey, preyS, mate, herdN, hx, hy, runner, rival, rivalD, defend,
  nearD, nearX, nearY, ownSp, compN, cx, cy, bx0, bx1, by0, by1, wantFoster, palB, foster, woo, hmOn, smallPE, peB, gB, gD, femNear, sawH, flankK,
  momY, yx, yy, yn, mingleOn, nC, bigOn, memMates, mN, mX, mY, momS, standMate, hideMe, waryR, joinOn, kinB, pkN, ptB, ptD, myL, seeL, fbN, shN,
  myPk26, pmN, pmSX, pmSY, pmNear, shM, shJoin, shB, gpOn, gpN, gpB, gpD, gpNear, gpM, gaB, starveK, rw, mkN, mkB, mkW, dN, wyS, wyX, wyY, wyND, wyNA,
  wyK, spreadOn, rapND, rapNV, s1, s2, crN, crX, crY) {
  // (KEEP NEAR THE THREE-HORNS, round seven: the hunter weighs the armed animals round each prey it is weighing; prey among them
  // is hard to pick off)
  if (mingleOn && nC > 0 && nDz > 0) { prey = null; preyS = -1e9; for (let i = 0; i < nC; i++) { const b = CB[i], s2 = CS[i] - T.mingle * 0.8 * dangerAt(b.x, b.y); if (s2 > preyS) { preyS = s2; prey = b; preyEV = CE[i]; preySure = CP[i]; } CB[i] = null; } }
  if (gPrey !== null && hunger > T.bigHunger && (prey === null || preyS <= T.huntBar * (1 - 0.5 * K))) { prey = gPrey; preyS = gS; preyEV = gEV; preySure = 0; }
  if (hPrey !== null) { if (prey === null || preyS <= T.huntBar * (1 - 0.5 * K)) { prey = hPrey; preyS = hS; preyEV = hEV; preySure = hSure; } else if (hS > T.huntBar * (1 - 0.5 * K) && hS > preyS && hPrey !== prevT) sim.tally[a.k].hardPassed++; }
  // (round thirteen, THE TURTLE ON THE SAND, the game's maker's "She crawls up the sand and digs a nest ... and the hatchlings run down to the
  // sea": on the beach she and her hatchlings are in the land's world, weighed as prey by the land's own rules (can it catch it, bring it
  // down, is it a meal worth the chase), except that a whole grown turtle in her shell is too hard for any hunter, the rule he kept for the
  // mosasaur; her young, and a hurt or very old turtle, are not)
  if (canHunt && !nwHunt && sim.sea && sim.sea.ashore.length > 0) { const AS = sim.sea.ashore;
    for (let i = 0; i < AS.length; i++) { const b = AS[i]; if (!b.alive || !(b.shore > 0)) continue;
      const dx = b.x - x, dy = b.y - y, d2 = dx * dx + dy * dy; if (d2 > R2) continue; const d = Math.sqrt(d2);
      const vis = b.seen * (coverOn ? hideAt(sim, b, b.cell) : 1) * stillOf(T, b);
      if (!(d < see * vis || (hunting && b === prevT) || (b.v > 0.19 && d < hear * (0.4 + 0.6 * b.v / b.vtop) * b.findK) || d < nose * 0.6 * b.findK || d < 6 + 12 * b.findK)) continue;
      if (b.grow >= 1 && b.health >= 0.6 && !(b.failing > 0)) continue;
      const myHit = T.wound * a.strike / b.tough, itsHit = T.wound * b.strike / a.tough; if (!(myHit * packK > 0.015 && b.m > a.m * 0.004) || (b === a.nwRef && tick < a.nwUntil)) continue;
      const fights = b.grow > 0.6 && b.g[G.boldness] > 0.45 && itsHit > 0.03, vMe = a.vtop * a.slow, vIt = b.vtop * b.slow;
      let catchP = 0.5 + 6 * (vMe - vIt) / (vMe + vIt) + 0.3 * (a.windSecs * a.wind - b.windSecs * b.wind) / (a.windSecs + b.windSecs) - 0.3 * d / R;
      if (fights && catchP < 0.7) catchP = 0.7; if (catchP > 1) catchP = 1; if (catchP < 0) catchP = 0;
      const hp = b.health < 0.25 ? 0.25 : b.health, kill = Math.min(1, myHit * packK * 5 / hp), risk = fights ? Math.min(1.5, itsHit * 5 / packK * hp) : 0;
      const meal = Math.min(1, b.m * T.meatShare * T.meatValue * PLANT_KCAL / ((a.eMax * 0.5 + PLANT_KCAL) * (herds && g[G.herding] > 0.4 ? 1 + Math.min(5, a.herdN) * 0.6 : 1)));
      const worthK = T.mealOK > 0 && meal < T.mealOK ? meal / T.mealOK : 1;
      let s = catchP * kill * (0.35 * worthK + 0.65 * meal) - risk * (1.3 - 0.6 * g[G.boldness] + T.preyTaste * g[G.safePrey]) * (1 - 0.5 * K) + (rng.next() - 0.5) * 0.35 * (1 - g[G.intelligence]);
      if (b === prevT && hunting) s += d < 110 ? 0.4 : 0.2;
      if (s > preyS) { preyS = s; prey = b; preyEV = catchP * kill * meal; preySure = catchP * kill * Math.max(0, 1 - risk); } } }
  a.herdN = herdN; a.compN = compN;
  if (myPk26 !== null && pmN > 0) { a.pkX = pmSX / pmN; a.pkY = pmSY / pmN; a.pkT = tick; }   // (round twenty-six: where it sees its pack)
  gaPick = gaB;
  // (ROUND TWENTY-SIX, "A pack makes a show at a fed mid hunter": a hunter that raptors have made a show at for a few seconds gives way to them or turns on
  // them, once a show: the more of them, and the smaller and the fuller it is, the likelier it gives way (showGive). Giving way, it leaves the body to them
  // and keeps off it for half a day; not, it turns on the nearest and strikes it if it is in reach: a show that fails costs the pack a raptor struck)
  if (gpOn) { if (gpNear === 0) a.sgSeen = -1e9; else if (a.sgSeen < 0) a.sgSeen = tick; }
  if (gpNear > 0 && tick - a.sgSeen >= SHOW_WAIT) {
    if (tick - a.sgT > SHOW_MAX) { a.sgT = tick; const n = Math.max(gpN, gpM), p = showGive(sim, a, n); a.pkN = n;
      // (round twenty-eight: how much of a threat it takes them for, by how many they are and how hungry it is, against its one draw for this meeting)
      if (T.packBold > 0) { const mt = meetOf(sim, a, gpB.ground !== null ? gpB.ground : gpB.grp); a.sgWin = mt.v < (1 - T.packBold) * p + T.packBold * packThreat(sim, a, n); if (!a.sgWin) mt.lost = n; }
      else a.sgWin = p >= 1 || (p > 0 && rng.next() < p); }
    const RY = sim.tally[RAPTOR_K];
    if (a.sgWin) { const c = bodyOf(sim, a); if (prevWhy !== WHY_GAVE_PACK) { RY.showsWon++; sim.tally[a.k].gaveToPack++; tell(sim, a, EV.RAN, RAPTOR_K, 0, gpB.id); }
      a.state = FLEE; a.threat = gpB; a.target = null; a.food = null; a.why = WHY_GAVE_PACK; a.thinkAt = tick + ST(8); a.mealT = -1e9; if (c !== null) { a.shunC = c; a.shunCT = tick + TPD / 2; } return; }
    if (prevWhy !== WHY_TURN_PACK) RY.showsLost++;
    a.state = FIGHT; a.target = gpB; a.warnOf = null; a.threat = null; a.why = WHY_TURN_PACK; a.thinkAt = tick + ST(3); a.food = null;
    if (gpD < a.reachD + gpB.reachD * 0.5 + 2) { strike(sim, a, gpB); turnedOn(sim, a); }
    return; }
  // (round twenty, "Raptors seek their own": since when alone; the others it saw; the pack it keeps with, and being taken in)
  if (joinOn) {
    if (herdN > 0) a.loneT = -1; else if (a.loneT < 0) a.loneT = tick;
    if (kinB !== null) { a.kinX = kinB.x; a.kinY = kinB.y; a.kinT = tick; a.kinG = kinB.ground !== null ? kinB.ground : kinB.grp; }
    if (herdN > 0) joinPack(sim, a, x, y);
  }
  if (memMates && mN >= 2) { const kept = a.mgN * Math.pow(0.5, (tick - a.mgT) / TPY); if (mN >= kept) { a.mgN = mN; a.mgX = mX / mN; a.mgY = mY / mN; a.mgT = tick; a.mgB = w.bank[w.cellAt(a.mgX, a.mgY)]; } }
  if (palB !== null) { a.partner = palB; palB.partner = a; }
  // (the takedown weighed: the pack's numbers against the big hunter's size, strength and health give how long it would take
  // and how many blows it would deal meanwhile; the pack goes only if that would cost each of them no more than its share,
  // more the hungrier they are, and only for one on its own)
  let tdPick = false;
  if (tdB !== null && packN >= 2) {
    const b = tdB, n = 1 + packN, mm = b.momRef !== null ? b.momRef : b.famRef;
    const alone = b.compN === 0 && (mm === null || !mm.alive || Math.hypot(mm.x - b.x, mm.y - b.y) > 120);
    // (round four, the game's maker: "They should make smart decisions. So if its the only dino to eat then they can hunt it. Be if there
    // are easier ones then go for them." With "Easiest worth having", a lone giant plant eater is the pack's last choice: only when no
    // easier prey worth having is in reach, and only once it is "A lone giant when this hungry" empty; then the hungrier the pack, the
    // fewer of them it takes to go (the share each may lose, below, grows with hunger). They go in by the sides and dodge its blows)
    // (and only when it weighed the others with its pack about it: the pack's strength counts in how easy the others look)
    const giant = bigOn && (b.eats & B_MEAT) === 0 && flankK === 0, easier = prey !== null && preyS > T.huntBar * (1 - 0.5 * K);
    if (alone && (giant ? hunger > T.bigHunger && herd0 >= 2 && (!easier || (b === prevT && hunting)) : hunger > 0.3)) {
      // (with packs attacking from the sides and blows by angle: their blows land on the flanks, and only the one in front is struck)
      const flankB = (flankK > 0 || giant) && (b.eats & B_MEAT) === 0, myHitB = T.wound * a.strike / b.tough * (flankB ? 1 + (T.sideBlow - 1) * (giant ? 1 : T.angles) : 1), itsHitB = T.wound * b.strike / a.tough * (1 - (giant ? dodgeP(T, a, b) : dodgeOf(T, a, b))), steps = b.health / (n * myHitB / T.strikeEvery + 1e-9);
      // (and the one in front holds just out of its reach: half the blows it would deal land on nobody)
      const per = steps / T.strikeEvery * Math.min(1, itsHitB) / n / (flankB ? n * 2 : 1), hk = Math.max(K, Math.min(1, (hunger - 0.3) / 0.5)),
        // (round four: for a giant, the share each may lose that the pack will bear rises from a twentieth just past "A lone giant when this
        // hungry" to half when it is starving: staged, five or more raptors go just past half empty, three only when nearly starving)
        hg = giant ? Math.max(0, Math.min(1, (hunger - T.bigHunger) / Math.max(0.05, 1 - T.bigHunger))) : 0, go = per <= T.takeDown * (giant ? 0.05 + 0.45 * hg : 0.2 + 0.4 * hk);
      const Y = sim.tally[a.k]; if (b !== prevT) { Y.tdWeighed++; if (!go) Y.tdDeclined++; }
      if (go || (b === prevT && hunting)) { const s2 = T.huntBar + 0.3 + 0.2 * hk; if (s2 > preyS) { preyS = s2; prey = b; tdPick = true; preySure = 0; } }
    }
  }
  if (wantFoster) a.famRef = foster;
  preyEdge = starveK > 0 && prey !== null && !tdPick && edgeTarget(sim, a, prey);
  // (a hunter remembers where it last saw prey, and looks there first when it is hungry)
  if (prey !== null) { a.memFx = prey.x; a.memFy = prey.y; a.memFt = tick; }
  // (round seven: a remembering hunter marks the ground it has searched and where it saw prey; a plant eater notes the nearest
  // big armed herd animal, where it saw a hunter and how alarmed that leaves it, and how close its nearest herd mate is)
  if (hmOn) huntSaw(sim, a, peB);
  // (ROUND TWENTY, DUCK-BILLS RAISE THE ALARM: one that notices a hunter as a danger calls at once, unless a herd mate close by just has; its herd
  // mates in hearing then know where that hunter is as if they had noticed it themselves (makeCall). The game's warning call would sound here)
  if (T.herdAlarm > 0 && a.k === DUCK_K && sawH !== null && g[G.herding] > 0.2 && tick - a.alarmGT > ST(20) && !warnedNear(sim, a)) { a.alarmGT = tick; makeCall(sim, a, CALL_WARNING, sawH); sim.tally[a.k].alarms++; }
  if (!hunter) {
    a.gD = gB !== null ? gD : -1; if (gB !== null && herdN >= 3) { a.gX = gB.x; a.gY = gB.y; a.gT = tick; }
    // (its alarm rises with the time it has seen hunters: as much a fortieth of a day as at each of the old lab's looks, five steps apart)
    if (sawH !== null) { if (T.wanderAway > 0 || T.moveOff > 0) { a.hX = sawH.x; a.hY = sawH.y; a.hT = tick; } if (T.herdCycle > 0) a.alarm = Math.min(1.5, a.alarm + 0.04 * Math.min(1, (tick - a.thought) / DS(5))); }
  }
  a.nearD = compN > 0 ? nearD : -1;
  if (herdN > 0) { hx /= herdN; hy /= herdN; }
  // (round fourteen: where it keeps to: its own species' herd; with none of its own species about, the company of its kind)
  let pullN = herdN; if (ownSp && herdN === 0 && compN > 0) { hx = cx / compN; hy = cy / compN; pullN = compN; }
  // (round eighteen, "Small kinds live in pairs and threes", the game's maker's "have them live spread out in pairs and threes, so a raptor
  // pack never finds them all": it keeps with its nearest one or two (and its young keep with it), not with the whole group; with more of its
  // kind about than that, it moves off from the middle of them, the more of them the keener (below))
  let uSpread = 0;
  if (spreadOn && crN > 0) { const m = crN >= PAIR_N ? PAIR_N : crN; hx = m === 2 ? (s1.x + s2.x) / 2 : s1.x; hy = m === 2 ? (s1.y + s2.y) / 2 : s1.y; pullN = m;
    if (crN > PAIR_N) { crX /= crN; crY /= crN; uSpread = T.smallSpread * Math.min(0.45, 0.12 * (crN - PAIR_N)); } }
  // (round twenty-four, "The biggest female leads a raptor pack": a raptor of her pack that sees her keeps to her, not to the middle of those about it:
  // where she goes the pack goes, and it lies up about her)
  if (seeL) { if (T.femaleLead >= 1) { hx = myL.x; hy = myL.y; } else { hx += T.femaleLead * (myL.x - hx); hy += T.femaleLead * (myL.y - hy); } }   // (round twenty-six: as a dial, that share of the way from the pack's middle to her)
  // (round eighteen, "Small kinds get farther away", the game's maker: "If the raptors are killing them, then they should leave the area ...
  // Maybe they need to get further away". Main's record (rigs/ecosystem-rt18 kills18.mjs): of 286 killed by raptors, 281 had seen raptors
  // before their last hour, a raptor was within 150 m in most of their last two days' looks, and they hid in cover by it a third of that
  // time. Now a grown one that notices a raptor sets off for ground about AWAY_D m (times the number) beyond it, on the side away from it,
  // and makes that its home ground; it lies low only when one is close, after it or coming at it)
  const grownS = smallA && a.momRef === null && a.grow >= 0.5, awayOn = grownS && T.smallAway > 0;
  if (awayOn && a.rT === tick && !(tick < a.awUntil && Math.hypot(a.awX - a.rX, a.awY - a.rY) > 0.6 * AWAY_D * T.smallAway)) setAway(sim, a, a.rX, a.rY, AWAY_D * T.smallAway, TPD / 2);
  // (round eighteen, "Small kinds leave where family was killed": one of its own species killed by a raptor near it (in its senses, or
  // within BAD_R) in the last half day: it leaves for good, LEAVE_D m (times the number) away, and keeps out of that place from then on)
  if (grownS && T.smallLeave > 0 && sim.kills18 !== undefined) for (const ev of sim.kills18) {
    if (ev.lin !== a.lin || ev.form !== a.form || ev === a.leaveEv || tick - ev.tick > TPD / 2) continue; const dk = Math.hypot(ev.x - x, ev.y - y); if (dk > Math.max(BAD_R, see + hear * 0.5)) continue;
    a.leaveEv = ev; if (a.bad === null) a.bad = []; a.bad.push(ev.x, ev.y); if (a.bad.length > 2 * BAD_KEEP) a.bad.splice(0, 2);
    setAway(sim, a, ev.x, ev.y, LEAVE_D * T.smallLeave, TPD); a.awWhy = WHY_LEAVE; sim.tally[a.k].leftFamily++; break; }
  // (a small kind slower than the raptor does not move off while one it noticed is within AWAY_SLOW m: it would be heard; it lies low until
  // the raptor is farther (tried without: twice as many egg thieves were killed))
  const slowNear = (threat !== null && threat.k === RAPTOR_K && threatD < AWAY_SLOW && a.vtop * a.slow <= threat.vtop * threat.slow) || (rapND < AWAY_SLOW && a.vtop * a.slow <= rapNV)
    || (tick - a.rT < secs(60) && Math.hypot(a.rX - x, a.rY - y) < AWAY_SLOW && a.vtop * a.slow <= a.rV);   // (one it noticed in the last minute, where it was)
  const uAway = grownS && (T.smallAway > 0 || T.smallLeave > 0) && tick < a.awUntil && Math.hypot(a.awX - x, a.awY - y) > 20 && !slowNear ? 0.55 : 0;
  // (round nineteen, "... wary of hunters": moving off from the hunters it noticed far off, while there is still room; the nearer and the
  // more of them, the keener, so that hunger, thirst and its herd still win when the hunters are far and few. It remembers where they were
  // for an eighth of a day)
  let uWary = 0;
  if (wyS > 0.02 && (a.momRef === null || a.grow >= 0.5)) { uWary = Math.min(1, waryN) * Math.min(0.6, 0.15 * wyK + 0.45 * wyS); a.wyX = wyX / wyS; a.wyY = wyY / wyS; a.wyT = tick; }
  // -- carcasses and nests it can smell or see --
  let carc = null, carcD = 1e9, carcW = 0, raid = null, raidD = 1e9, rawC = null, rawW = 0; carcFill = 0; carcAvoid = false;
  // (round eighteen, "Small kinds get farther away": a little scavenger or egg thief takes that much less risk for hunger at a body (main's
  // record: of the small kinds raptors killed, the most had been going to bodies with raptors by them, hungry enough to risk it))
  const tolH = Math.max(0, Math.min(1, (hunger - 0.5) / 0.4)) * (smallA && T.smallAway > 0 ? Math.max(0, 1 - T.smallAway) : 1);   // (how much risk hunger makes it take: none until half empty, all at nine tenths)
  const dareA = dN > 0 ? dareOf(a, tolH) : 1;   // (round twenty-two: what a mid hunter dares at a body)
  // (round nineteen, HUNGRY RAPTORS HUNT, the game's maker: "raptors should be able to hunt and take down prey if they are hungry. Was there no prey
  // anywhere around?" Measured on main (rigs/ecosystem-rt19 starve19.mjs): prey was near the hungry raptors nearly all the time, but they
  // spent their days walking to one body and then another and back (a median of 48 times in their last two days they turned back to a body
  // they had just turned from), each time turned by a bigger hunter by it, and grew too tired to hunt. Now a grown raptor remembers the
  // bodies it has turned from in the last half day; such a body is worth less to it, and a hunt more against it, the hungrier it is
  // (huntK19: 0 under a third empty, 1 at four fifths))
  const hunt19 = T.raptorHunt > 0 && a.k === RAPTOR_K && a.grow >= 0.5; huntK19 = hunt19 ? Math.max(0, Math.min(1, (hunger - 0.3) / 0.5)) : 0;
  // (round twenty-four, with "Walks find their way out": only a body (or a nest to raid) on its own stretch of ground. A body across a lake
  // was set out for, found to have no way to, left for half a day, and the next body across the lake taken in its place: a mid hunter
  // and a pack of raptors stood a week on the lake's shore so, looking across at bodies they could not reach)
  const BODIES = smelt(sim, a), ownSt = T.routeCorner > 0 && w.island && !a.flies && (((a.eats & (B_CARRION | B_MEAT)) !== 0 && hunger > 0.12 && BODIES.length) || ((a.eats & B_EGGS) !== 0 && hunger > 0.2 && sim.nests.length)) ? w.stretchAt(x, y, a.m) : -2;
  const yfW = T.youngWater > 0 && a.k === FISHER_K && w.island ? T.youngWater * youngOf(a) : 0;   // (round twenty-seven)
  if ((a.eats & (B_CARRION | B_MEAT)) !== 0 && hunger > 0.12 && BODIES.length) {
    const C = BODIES, need = (a.eMax - a.energy) / (T.meatValue * PLANT_KCAL * ANIMAL_FOOD) + 0.01;   // (kg of meat that would fill it)
    for (let j = 0; j < C.length; j++) {
      // (its own kind's kill is meat to it; any other carcass is carrion, which only a carrion eater will take)
      // (and a small scavenger cannot open a big carcass: the hide is too thick until something bigger has been at it)
      const c = C[j]; if (c.meat < 1 || (c === a.shunC && tick < a.shunCT) || (c.by !== a.lin && ((a.eats & B_CARRION) === 0 || (!c.open && c.kg0 > a.m * T.openCarcass)))) continue; const d = Math.hypot(c.x - x, c.y - y);
      // (a carcass is smelt from much farther than a living animal, a big one from farther still)
      const rr = Math.min((40 + a.walk * DAY_SECS / 3) * rk, Math.max(see, nose * 2.5 * (c.kg0 > 16 ? Math.sqrt(Math.sqrt(c.kg0 / 16)) : 1)));   // (but no farther than it can walk in a third of a day)
      if (d >= rr || !(a.bank === c.bank || a.bank === 2 || c.bank === 2 || a.flies)) continue;
      if (ownSt >= 0 && w.stretchAt(c.x, c.y, a.m) !== ownSt) continue;
      // (round eighteen, "Full hunters lie up": a full hunter takes a body only close by, the closer the fuller (all the way to LIE_NEAR m))
      if (fullK > 0 && d >= rr + (LIE_NEAR - rr) * fullK) continue;
      // (round nineteen, "Full hunters leave the body": nor the body it has walked off from, until it is hungry again)
      if (fullK > 0 && c === a.lvC && T.fullLeave > 0 && d >= LIE_NEAR) continue;
      // (round twenty-two, "Mid hunters feed as long as they dare": nor a body by the place it left for its dare in the last two of the lab's hours: it
      // remembers why, out of sight of that hunter too (watched: it went back as soon as it lost sight of it, or to another body lying by it, and left again))
      if (dN > 0 && tick - a.drT < DR_BACK && Math.abs(c.x - a.drX) + Math.abs(c.y - a.drY) < 80) continue;
      // (the best meal for the walk: what it could eat of it, against how far it is; scraps are not worth a big animal's trip)
      // (IT SETS OUT ONLY FOR A CARCASS THAT WILL REPAY THE WALK: what will be left of it when it gets there, the rot
      // allowed for, must be worth more food than walking there and back burns. A hungry tyrant used to spend
      // nearly half its hungry time walking to carcasses, most of them scraps or gone when it came, with prey round it)
      const left = c.meat * Math.pow(sim.rotDay, d / (a.walk * a.slow + 0.01) / DAY_SECS);
      const repays = Math.min(left, need) * T.meatValue * PLANT_KCAL * ANIMAL_FOOD * (c.by === a.lin && a.eff[6] > a.eff[5] ? a.eff[6] : a.eff[5]) > a.moveK * d * 2 * T.carcassRepay;
      let worth = Math.min(c.meat, need) / (d + 40); const w0 = worth;
      // (round twenty-six, "A raptor that ran goes back to its pack": the body it ran from is worth that much less, unless its pack is at it)
      if (fbN > 0 && c === a.fbC && tick - a.fbT < FB_T && !(tick - a.pkT < TPD / 16 && Math.hypot(a.pkX - c.x, a.pkY - c.y) < 60)) worth *= 1 - Math.min(1, fbN);
      // (WEIGH DANGER BEFORE SETTING OUT: a carcass with a danger by it is worth less, unless hunger leaves no better choice)
      if (T.dangerAhead > 0 && nDz > 0 && (T.carcassRepay > 0 ? repays : c.meat * 60 > need)) { if (worth > rawW) { rawW = worth; rawC = c; } const z = dangerAtBody(c.x, c.y); if (z > 0) worth *= Math.max(0, 1 - T.dangerAhead * z * (1 - tolH)); }
      // (round twelve, "Give way to a stronger hunter": a body a stronger hunter of another kind is at, or heading for, is left to it, unless
      // hunger leaves no better choice (the fight record: a well-fed mid hunter walking to the body a well-fed tyrant was going to, and killed)
      if (nSh > 0) for (let i = 0; i < nSh; i++) if ((SH[i].food === c && (SH[i].state === FEED || SH[i].state === TO_FOOD)) || Math.abs(SH[i].x - c.x) + Math.abs(SH[i].y - c.y) < 50 + 2 * SH[i].reachD) { worth *= rw > 0 ? 1 - (1 - tolH) * SHK[i] : tolH; break; }   // (round twenty: by how much of a danger it is)
      // (round twenty-two, "Mid hunters feed as long as they dare": a body where the risk comes near what it dares is worth less, and nothing once past it)
      if (nDr > 0) { const rc = dN * riskAt(a, c.x, c.y) / dareA; if (rc > 0.6) worth *= 1 - smooth01((rc - 0.6) / 0.2); }
      // (round twelve, the small kinds: "more cautious", a body with no cover by it to run to is worth less; "avoid raptors", one near where
      // it saw raptors in the last two days is worth less, the nearer the less)
      if (smallA) { if (T.smallWary > 0 && !coverBy(sim, a, c.x, c.y)) worth *= 1 - 0.5 * Math.min(1, T.smallWary);
        if (T.shunRaptors > 0 && tick - a.rT < 2 * TPD * (1 + T.smallAway)) worth *= Math.max(0.05, 1 - T.shunRaptors * Math.max(0, 1 - Math.hypot(c.x - a.rX, c.y - a.rY) / (300 + 150 * T.smallAway)));
        // (round eighteen: "... stay away longer": the place raptors were seen is kept (1 + "get farther away") times as long and half as wide again; a
        // place its family was killed, for good)
        if (a.bad !== null) worth *= badAt(a, c.x, c.y, T.smallLeave); }
      // (round twenty: the mid hunter it remembers counts by what it was doing when seen, but only for an eighth of a day: it cannot know a full
      // one lying up then is not hungry and about now)
      if (waryR > 1 && tick - a.rT < TPD) worth *= Math.max(0.05, 1 - T.raptorWary * (rw > 0 ? 1 - (1 - a.rK) * Math.max(0, 1 - (tick - a.rT) / (TPD / 8)) : 1) * Math.max(0, 1 - Math.hypot(c.x - a.rX, c.y - a.rY) / WARY_R));
      // (round nineteen, "Hungry raptors hunt": a body it has lately turned from is worth less, the hungrier it is the less)
      if (hunt19 && turnedFrom(a, c, tick)) worth *= Math.max(0.05, 1 - T.raptorHunt * (0.3 + 0.7 * huntK19));
      if (yfW > 0) { const W0 = w.wade(), f = W0.at(W0.inTo(YF_DEEP, a.m), c.x, c.y); worth *= 1 - 0.95 * yfW * smooth01((f - YF_NEAR) / YF_FAR) * (1 - tolH); }   // (round twenty-seven, "Young fishers keep near the water": a body far from it is worth less, unless it is starving)
      if (PB && PROBE.carc) PROBE.carc(a, c, d, w0, worth, T.carcassRepay > 0 ? repays : c.meat * 60 > need, tolH);
      if ((T.carcassRepay > 0 ? repays : c.meat * 60 > need) && worth > carcW) { carcW = worth; carc = c; carcD = d; carcFill = Math.min(1, left / need); }
    }
  }
  carcAvoid = rawC !== null && carc !== rawC; carcRaw = rawC; carcTurned = hunt19 && carc !== null && turnedFrom(a, carc, tick);
  if ((a.eats & B_EGGS) !== 0 && hunger > 0.2 && sim.nests.length) {
    const N = sim.nests;
    for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (let j = gr.nHead[by * gr.gw + bx]; j >= 0; j = gr.nNext[j]) {
      const c = N[j]; if (c.n < 1 || c.lin === a.lin) continue; const d = Math.hypot(c.x - x, c.y - y);
      if (d < nose && d < raidD && (a.bank === c.bank || a.bank === 2 || a.flies) && !(ownSt >= 0 && w.stretchAt(c.x, c.y, a.m) !== ownSt)) { raid = c; raidD = d; }   // (round twenty-four: a nest on its own ground, as a body above)
    }
  }

  thinkNeeds(sim, a, T, g, w, tick, Bal, rng, asleep, light, adult, herds, see, hear, nose, e, hunger, PB, st, hunting, prevT, prevFood, K, ehGo, ehTired,
    hunter, canHunt, fullK, smallA, ready, herd0, packK, x, y, coverOn, groundsOn, myS, lead, keepClear, keepR, tdB, packN, gPrey, gS, hPrey, hS,
    turned, threat, threatD, threatU, prey, preyS, mate, herdN, hx, hy, runner, rival, rivalD, defend, nearD, nearX, nearY, cx, cy, woo, smallPE, gB,
    gD, femNear, momY, yx, yy, yn, momS, standMate, hideMe, joinOn, pkN, ptB, ptD, fbN, shN, myPk26, pmNear, shM, shJoin, shB, gaB, mkN, mkB, mkW, dN,
    wyND, wyNA, crX, crY, tdPick, pullN, uSpread, awayOn, slowNear, uAway, uWary, carc, carcD, raid, dareA, hunt19);
}
// (third part: its needs, and the most urgent wins)
function thinkNeeds(sim, a, T, g, w, tick, Bal, rng, asleep, light, adult, herds, see, hear, nose, e, hunger, PB, st, hunting, prevT, prevFood, K, ehGo, ehTired,
  hunter, canHunt, fullK, smallA, ready, herd0, packK, x, y, coverOn, groundsOn, myS, lead, keepClear, keepR, tdB, packN, gPrey, gS, hPrey, hS,
  turned, threat, threatD, threatU, prey, preyS, mate, herdN, hx, hy, runner, rival, rivalD, defend, nearD, nearX, nearY, cx, cy, woo, smallPE, gB,
  gD, femNear, momY, yx, yy, yn, momS, standMate, hideMe, joinOn, pkN, ptB, ptD, fbN, shN, myPk26, pmNear, shM, shJoin, shB, gaB, mkN, mkB, mkW, dN,
  wyND, wyNA, crX, crY, tdPick, pullN, uSpread, awayOn, slowNear, uAway, uWary, carc, carcD, raid, dareA, hunt19) {
  // -- weigh the needs --
  // (on the island: how far it must WALK to fresh water, from the land file, in cells; round cliffs and lakes, never the sea)
  const wd = w.water(), inWat = a.inW > 0 && w.wade().depth(x, y) > 0, cellsToWater = w.island ? (a.flies ? wd.d[a.cell] : (inWat ? w.drinkD(a.inX, a.inY, a.m) : w.drinkD(x, y, a.m)) / CELL) : wd.d[a.cell];   // (round twenty-seven: in the water, as from where it went in)
  let uFear = threatU;
  let stand = false, whyFear = 6, aside = false;
  // (round twelve, "Small kinds are more cautious": one at a body or on its way to one leaves sooner when a hunter comes)
  if (smallA && T.smallWary > 0 && threat !== null && (a.state === FEED || a.state === TO_FOOD)) uFear *= 1 + 0.5 * T.smallWary;
  if (threat !== null) {
    const myHit = T.wound * a.strike / threat.tough;
    // (a bold, armed animal that cannot outrun it, or has young beside it, turns and fights)
    // (and the very boldest stand even when they could have run: that is what boldness costs)
    // (it only turns on a hunter that is hunting, or one right on top of it or its young: a hunter resting or feeding at a distance is watched, not charged)
    const tt = threat.target, hunting = threat.state === CHASE || threat.state === STALK;
    // (DEFENCE OF YOUNG, a gene of its own: how fiercely a parent with young at its side turns on a threat, and from how far)
    const guard = a.dependents > 0 ? g[G.defence] : 0;
    const pressing = (hunting && (tt === a || (tt !== null && tt.momRef === a && guard > 0.3) || threatD < 45)) || (threatD < (guard > 0.3 ? TURN_AT + 50 * guard : TURN_AT) && threat.state !== REST && threat.state !== FEED && threat.state !== FLEE);
    if (!turned && pressing && (adult || a.m > threat.m * 2) && myHit > 0.04 && (g[G.boldness] > 0.5 || guard > 0.3) && (a.vtop * a.slow < threat.vtop * threat.slow * 1.15 || guard > 0.3 || a.wind < 0.2 || g[G.boldness] > 0.75)) { stand = true; whyFear = guard > 0.3 ? 9 : 8; if (threatD > (guard > 0.3 ? Math.max(45, 14 + 50 * guard) : 45)) uFear *= 0.25; }
    else if (!pressing && !turned && uFear > 0.3 && g[G.boldness] > 0.5 && myHit > 0.04) uFear = 0.3;
    // (round twelve, GIVE WAY TO A STRONGER HUNTER, the game's maker's "less aggressive": the fight record showed grown mid hunters
    // and fishers dying mostly when they stood their ground against a tyrant that was not hunting them, both well fed, the two making
    // warning shows at each other until it came to blows. Now a meat eater does not stand against, nor warn off, a meat eater of
    // another kind that would get the better of it (its blows against the other's, each by health and the other's toughness, the
    // other's counted "Give way to a stronger hunter" times), unless it guards its young from one that is hunting (a parent gives way to
    // one only passing, its young follow it: the fight record showed fishers with young making shows at tyrants walking by and striking
    // first): it moves off, and keeps well clear; inside the
    // distance the other would strike from, it runs (watched: one walking off at the edge of a tyrant's reach was struck again and again))
    // (ROUND TWENTY-FIVE, "It faces a hunter it cannot outrun" (`standCornered`): not when the other is hunting it and is the faster of the two.
    // Watched on main: an 8.7 t fisher, unhurt, bigger than the 7.6 t tyrant hunting it, gave way to it by this rule and ran; the tyrant ran it
    // down over 120 m and struck it six times from behind, and it never struck back. Forty-four of 53 grown fishers killed died so, running.
    // Giving way was made for a hunter only passing; from one that is after it and faster, running only means being struck from behind)
    const cornered = T.standCornered > 0 && hunting && tt === a && a.vtop * a.slow < threat.vtop * threat.slow;
    if (stand && T.giveWay > 0 && !cornered && (a.eats & B_PREY) !== 0 && (threat.eats & B_PREY) !== 0 && threat.k !== a.k && (guard <= 0.3 || !hunting) && threat.health * threat.strike / a.tough * T.giveWay > a.health * a.strike / threat.tough) {
      stand = false; aside = true; if (uFear < 0.6) uFear = 0.6; if (hunting || threatD < TURN_AT + threat.reachD + a.reachD) { keepClear = false; if (uFear < 0.9) uFear = 0.9; } else if (!keepClear || keepR < threat.reachD + a.reachD + 30) { keepClear = true; keepR = threat.reachD + a.reachD + 30; } if (prevWhy !== WHY_KEEP_CLEAR) sim.tally[a.k].gaveWay++; }
    // (round twenty-one, "Mid hunters keep from tyrants about to hunt": keeping clear of one counts for more the sooner it will hunt, above the
    // watching a bold one gives a hunter not pressing it, and above a mate or lying up)
    if (mkW > 0 && threat === mkB && keepClear && !stand) { const v0 = threatU + 0.3 * Math.min(1, mkN) * mkW; if (v0 > uFear) uFear = v0; }
  } else if (a.hitBy !== null && a.hitBy.alive && tick - a.hitAt < ST(6) && a.hitBy.lin !== a.lin) {
    // (struck by something that is no hunter of its kind: it hits back if it can win, else it runs)
    threat = a.hitBy; threatD = Math.hypot(threat.x - x, threat.y - y); uFear = 1.5;
    stand = g[G.boldness] > 0.4 && a.health * a.strike / threat.tough > 1.3 * threat.health * threat.strike / a.tough; whyFear = 8;
  } else if (runner !== null && rng.next() < g[G.herding]) { uFear = 0.5; whyFear = 7; }
  // (round twenty-two, "Mid hunters feed as long as they dare": at a body or on its way to one, the risk from the bigger hunters it weighed, against its
  // dare. A hunter that will soon hunt and comes at it at a run it runs from. Otherwise, as the risk times the number passes its dare, leaving grows
  // from less than its hunger to more (from 0.8 to 1.2 of its dare): it walks off from the one that brings the most risk)
  let dareLeave = false, dareK = 0, dareBy = false;
  if (nDr > 0 && (st === FEED || st === TO_FOOD) && prevFood !== null && prevFood.meat !== undefined) {
    let iB = -1, vB = 0, dB = 0;
    for (let i = 0; i < nDr; i++) { const b = DRB[i], d = Math.hypot(b.x - x, b.y - y), db = Math.hypot(b.x - prevFood.x, b.y - prevFood.y), dd = db; if (dd < 2.5 * DR_NEAR) dareBy = true; if (dd >= DR_FAR) continue;
      const v = DRS[i] * smooth01((DR_FAR - dd) / (DR_FAR - DR_NEAR)) * (DRC[i] > 0 ? 1.5 : 1); if (v > vB) { vB = v; iB = i; dB = d; } }
    if (iB >= 0) { const b = DRB[iB];
      if (DRC[iB] === 2 && DRS[iB] > 0.5) { if (uFear < 0.95) { uFear = 0.95; threat = b; threatD = dB; keepClear = false; stand = false; aside = false; whyFear = 6; } }
      else { dareK = dN * vB / dareA; const uL = (hunger + 0.28) * (0.7 + 0.6 * smooth01((dareK - 0.8) / 0.4));
        if (dareK > 0.8 && uL > uFear) { uFear = uL; threat = b; threatD = dB; keepClear = true; keepR = 50; stand = false; aside = false; dareLeave = true; } } }
  }
  // (round eight: a herd mate that could fight stands with a mother of its herd standing guard against a hunter)
  let joinT = null;
  if (standMate !== null && adult && (threat === null || threat === standMate.threat) && T.wound * a.strike / standMate.threat.tough >= 0.04) { joinT = standMate.threat; threat = joinT; threatD = Math.hypot(joinT.x - x, joinT.y - y); if (uFear < 0.9) uFear = 0.9; }
  if (momS && threat !== null && threat.target !== null && (threat.target.momRef === a || (threat.target.mom === a.id && threat.target.grow < 0.5)) && (threat.state === CHASE || threat.state === STALK) && uFear < 0.95) uFear = 0.95;
  if (defend !== null && threat === null && adult && g[G.boldness] > 0.5 && T.wound * a.strike / defend.tough > 0.04) { threat = defend; threatD = Math.hypot(defend.x - x, defend.y - y); stand = true; whyFear = 21; uFear = 0.6 * g[G.boldness]; }
  const dry = 1 - (a.water < 0 ? 0 : a.water); let uThirst = dry * dry * 1.3;
  // (it sets out for water in time: the farther off the water is, the sooner, so that it arrives before it is dry)
  // (seconds to get there at a trot, half a day to spare, against the seconds of water it has left)
  if (cellsToWater > 2 && wd.near[a.cell] >= 0 && cellsToWater * CELL / (a.walk + 0.3 * (a.vtop / a.runK - a.walk)) * 1.5 + DAY_SECS * 0.5 > a.water / (a.wSec * 1.3) && uThirst < 0.9) uThirst = 0.9;
  const sightBest = a.seeD > a.seeN ? a.seeD : a.seeN, sightNow = a.seeD * light + a.seeN * (1 - light), sleepy = sightNow < 0.45 * sightBest;
  const hot = (sim.heat > 0 ? sim.heat : 0) * a.heat;
  let uRest = a.tired * a.tired * 0.9 + (sleepy ? (a.tired > 0.25 ? 0.3 : 0.1) : 0) + (hot > 0.45 ? hot - 0.45 : 0), whyRest = hot > 0.45 && hot - 0.45 > a.tired * 0.5 ? 5 : sleepy && a.tired < 0.75 ? 4 : 3;
  // (once asleep in its dark hours it sleeps them through, unless something presses)
  if (asleep && sleepy && uRest < 0.22) { uRest = 0.22; whyRest = 4; }
  if (a.wind < 0.15 && a.state !== FLEE) { uRest += 0.25; whyRest = 26; }
  // (a HUNTER that has lain down sleeps until it is rested. Hunger used to get it up half rested, and then it was too
  // tired to start a hunt (see canHunt) the whole time it was up: it could only trudge from carcass to carcass with
  // prey all round it. Real hunters lie up most of the day and hunt rested. Danger, thirst or its mother still move it)
  // (HUNTING BY NIGHT, round seven: a hunter that sees nearly as well by night as by day sleeps by day and stays up by night,
  // when the plant eaters sleep and see less)
  let nightK = 0;
  if (hunter && T.nightHunt > 0 && sim.smart) { nightK = T.nightHunt * Math.max(0, Math.min(1, (a.seeN / (a.seeD + 1e-9) - 0.4) / 0.4)); if (nightK > 0) { if (light > 0.6 && a.tired > 0.15 && !hunting) { uRest += 0.35 * nightK; if (uRest > 0.3) whyRest = WHY_DAY_SLEEP; } else if (light < 0.3) uRest -= 0.35 * nightK; } }
  // (round twenty-one: one that walked to a herd and has the young or weak one it came for in sight rests less and gets up to it sooner, by how
  // hungry it is (ehTired, above): a starving one wants it more than sleep)
  const ehK = ehTired > 0 && prey !== null && edgeTarget(sim, a, prey) && (prey.eats & (B_MEAT | B_FISH)) === 0 ? ehTired : 0;
  if (ehK > 0) uRest *= 1 - 0.5 * ehK;
  let lieUp = hunter && asleep && a.tired > T.restedToRise + 0.4 * K + ehK;
  if (nightK > 0.3 && light < 0.3 && a.tired < 0.6) lieUp = false;
  let uHunger = hunger < 0.06 ? 0 : hunger;
  const bar = T.huntBar * (1 - 0.5 * K);   // (a hungry hunter settles for slimmer chances)
  if (hunter) uHunger = carc !== null ? hunger + 0.2 : (prey !== null && preyS > bar) || gaB !== null ? 0.25 + 0.75 * hunger : a.eff[3] * a.smallK > 0.1 ? hunger * 0.8 : hunger > 0.35 ? hunger * 0.8 : 0;
  // (a hunter that holds ground will not start a clutch while another nest of its kind lies on that ground: the land
  // only has room for so many breeding territories, and that, not food alone, is what caps the hunters' numbers)
  // (with the males holding the ground this rule is gone: a female nests in the ground of the male she mated with, beside the others)
  let crowded = false;
  if (ready && hunter && g[G.territory] > 0.25 && !groundsOn) { const rr = 150 + 900 * g[G.territory], N = sim.nests; for (let i = 0; i < N.length && !crowded; i++) { const q = N[i]; if (q.alive && q.lin === a.lin && Math.abs(q.x - x) < rr && Math.abs(q.y - y) < rr) crowded = true; } }
  const heard = ready && mate === null && tick - a.callT < TPD / 2 && a.caller !== null && a.caller.alive && Math.abs(a.callX - x) + Math.abs(a.callY - y) > 20;
  let uMate = ready && !crowded ? (mate !== null ? 0.42 : heard ? 0.3 : 0.2) : 0;
  // (BREEDING GROUNDS, with the switch on: a ready female with no male in reach goes to her kind's breeding ground and waits
  // there; a grown male fed well enough to call goes there too (in the breeding season, if there is one: then strongly; with
  // no season, in his free time), and stays about it; a female carrying eggs goes there to lay them, below)
  let bg = null, bgD = 0, bgGo = 0;
  if (T.breedGrounds > 0 && adult && sim.breeding.length) {
    bg = groundOf(sim, a);
    if (bg !== null) { bgD = Math.hypot(bg.x - x, bg.y - y);
      // (GROUNDS ONLY IF NO MATE, round seven, the game's maker's way: a mate wherever one is met; a ready female drifts toward the
      // ground only after a day with no male in reach, a fed male only with no ready female in reach; the pull is weak, so they
      // eat, drink, rest and flee as usual on the way)
      // (round eight: the pull and the wait are numbers; with "Both sexes alike" a male waits as long as a female, with the same pull)
      if (T.groundsWay > 0) {
        const wait = T.groundsWait * TPY;
        // (round eight, "A male's call comes first": a female that hears a male of her kind calling has found a mate: she goes to him, not to the ground)
        if (ready) { if (mate === null && a.readyAt >= 0 && tick - a.readyAt > wait && !(T.groundsCall > 0 && heard)) bgGo = 1; }
        else if (a.sex === 0 && e > T.callFed && a.dependents === 0 && (!(T.breedSeason > 0) || inSeason(sim))) {
          if (femNear) a.noMateAt = -1; else { if (a.noMateAt < 0) a.noMateAt = tick; if (!(T.groundsBoth > 0) || tick - a.noMateAt > wait) bgGo = 2; } }
        else a.noMateAt = -1;
        if (bgGo > 0) { a.bgX = bg.x; a.bgY = bg.y; a.bgT = tick; const pull = bgD > GROUND_R * 0.6 ? T.groundsPull : Math.round((T.groundsPull - 0.1) * 1000) / 1000; if (uMate < pull) uMate = pull; }
      } else {
        if (ready) { bgGo = 1; if (mate === null) uMate = bgD > GROUND_R * 0.6 ? 0.5 : 0.25; }
        else if (a.sex === 0 && e > T.callFed && a.dependents === 0 && (!(T.breedSeason > 0) || inSeason(sim))) { bgGo = 2; uMate = bgD > GROUND_R * 0.6 ? (T.breedSeason > 0 ? 0.4 : 0.25) : 0.12; }
        // (once on its way it keeps going: a rest or a drink on the way, but not a change of mind every time it is a little tired)
        if (bgGo > 0 && st === SEEK && (prevWhy === WHY_TO_GROUND || prevWhy === WHY_MALE_GROUND) && bgD > GROUND_R * 0.6) uMate += 0.25;
      } }
  }
  // (round two, A READY FEMALE CALLS: a grown male fed well enough to breed that has heard a ready female of his kind calling, in the
  // last half day, goes to her; a mate who calls is a mate found, so it comes before his breeding ground)
  const heardF = T.femaleCalls > 0 && a.sex === 0 && adult && e > T.callFed && a.dependents === 0 && tick - a.fcallT < TPD / 2 && a.fcaller !== null && a.fcaller.alive && a.fcaller.gravid === 0 && a.fcaller.nest === null && Math.abs(a.fcallX - x) + Math.abs(a.fcallY - y) > 20;
  if (heardF && uMate < 0.36) uMate = 0.36;
  // (round three, the game's maker: "If both sexes want to breed at the same time and both head to the breeding ground, and mate at
  // the first opportunity, then it should work." With "Mating comes first", while his kind has room for young, a male that has
  // heard a ready female goes to her ahead of driving off rivals: round two's tyrant males spent the breeding season chasing one
  // another about the east of the island while three ready females called from the west, and the family aged out)
  if (heardF && T.mateFirst > 0 && sim.roomNow && sim.roomNow[roomIx(sim, a)] >= 1) { const v = 0.36 + 0.4 * T.mateFirst; if (uMate < v) uMate = v; }
  // (the run log: a female fed and ready to breed: was there a male in reach, and was she kept from it by a nest too near)
  if (ready) { const Y = sim.tally[a.k]; Y.ready++; if (mate === null) Y.readyNoMale++; if (crowded) Y.readyBlocked++; if (a.readyAt < 0) a.readyAt = tick; if (bg !== null && bgD < GROUND_R) { Y.readyAtGround++; if (mate === null) Y.readyNoMaleAtGround++; } }
  let uKin = 0, kin = 0;
  // (YOUNG STAY WITH THE HERD, round seven: a plant eater under half grown keeps closer to its mother and its herd)
  const youngK = T.youngStay > 0 && !hunter && a.grow < 0.5 ? T.youngStay : 0;
  if (a.momRef !== null) {
    if (!a.momRef.alive || tick - a.born > a.momRef.careSteps) { const m = a.momRef; m.dependents--; a.momRef = null;
      // (FAMILY GROUPS: in a kind that hunts, the young of a female living in a male's ground stay with her once her care
      // ends, until nearly grown, and feed where she feeds: at the group's kills and carcasses)
      if (m.alive && m.grp !== null && (m.eats & B_MEAT) !== 0 && a.grow < T.familyYoung) a.famRef = m; }
    else { const m = a.momRef, dm = Math.hypot(m.x - x, m.y - y); if (dm > 28 - 13 * youngK) { uKin = (0.35 + 0.5 * m.g[G.care] + Math.min(0.3, dm / 400)) * (1 + 0.5 * youngK); kin = 1; }
      // (out of her reach: she comes to know which of her young is farthest from her)
      if (dm > 45 && (m.kid === null || !m.kid.alive || m.kid.momRef !== m || tick - m.kidAt > ST(12) || dm >= m.kidD)) { m.kid = a; m.kidD = dm; m.kidAt = tick; } }
  }
  // (A MOTHER WITH FOOD TO GIVE GOES BACK TO HER YOUNG. She passes food only to young within a few steps of her, and
  // she walks to her meals at more than twice a hatchling's pace: half the hatchlings that starved did so with a fed
  // mother who was somewhere else. Real parents that feed their young carry the food back to them)
  if (kin === 0 && a.famRef !== null) {
    if (!a.famRef.alive || a.grow >= T.familyYoung) { a.famRef = null; if (a.grow >= T.familyYoung) { leaveFamily(sim, a); if (a.left && a.state === CROSS) return; } }
    // (while she hunts or fights it stays back, as a lion's cubs do, and comes to the kill after: following her into a hunt
    // is how the young were gored by the defenders of what she hunted)
    else { const m = a.famRef, dm = Math.hypot(m.x - x, m.y - y); if (dm > 45 && !busyFighting(m)) { uKin = 0.3 + Math.min(0.3, dm / 400); kin = 4;
      // (round twenty-seven, "Young fishers keep near the water": it does not follow its family far from the water)
      if (T.youngWater > 0 && a.k === FISHER_K && w.island) { const W0 = w.wade(); uKin *= 1 - T.youngWater * youngOf(a) * smooth01((W0.at(W0.inTo(YF_DEEP, a.m), m.x, m.y) - YF_NEAR) / YF_FAR); } } }
  }
  // (a male keeps with his partner)
  if (kin === 0 && a.partner !== null && a.partner.alive) { const dp = Math.hypot(a.partner.x - x, a.partner.y - y); if (dp > 60) { uKin = 0.25 + Math.min(0.2, dp / 600); kin = 5; } }
  // (round twenty-six, "A young raptor leaves with a brother or sister": it keeps with the one it left home with, until either is in a pack (the two may make one).
  // As strongly as a young one keeps to its mother: weaker, the two slept where each happened to be and were apart within the day)
  if (a.sibRef !== null) { const sb = a.sibRef; if (!sb.alive || a.ground !== null || a.grp !== null || sb.ground !== null || sb.grp !== null) a.sibRef = null;
    else if (kin === 0) { const ds = Math.hypot(sb.x - x, sb.y - y); if (ds > SIB_D) { uKin = Math.min(1, T.leaveTwo) * (0.5 + Math.min(0.4, ds / 300)); kin = 8; } } }
  if (a.dependents > 0 && kin === 0 && a.kid !== null && a.kid.alive && a.kid.momRef === a && tick - a.kidAt < ST(12) && a.milk > a.kid.eMax * T.carryBack) { uKin = 0.35 + 0.5 * g[G.care]; kin = 3; }
  if (a.nest !== null && kin === 0) { const dn = Math.hypot(a.nest.x - x, a.nest.y - y); if (dn > 45) { uKin = 0.25 + 0.75 * g[G.care]; kin = 2; } }
  if (kin === 0 && a.gravid > 0 && bg !== null && bgD > GROUND_R * 0.5 && !(T.groundsWay > 0 && bgD > GROUND_R * 2)) { uKin = 0.55; kin = 7; }
  let uHerd = 0, whyHerd = 15;
  // (HERDS BUNCH UP OR SPREAD OUT, round seven: how close it keeps to the herd goes with its alarm)
  const cyc = T.herdCycle > 0 && !hunter ? cycleOf(a.alarm, T.herdCycle) : 1;
  if (herds && g[G.herding] > 0.2) {
    if (pullN > 0) { const dc = Math.hypot(hx - x, hy - y), comfy = (26 + 5 * Math.sqrt(pullN)) * cyc * (1 - 0.5 * youngK); if (dc > comfy) { uHerd = g[G.herding] * Math.min(1, (dc - comfy) / 90) * 0.55 * (1 + youngK); if (cyc < 0.9) whyHerd = WHY_BUNCH; } }
    else if (Math.abs(a.homeX - x) + Math.abs(a.homeY - y) > 120) uHerd = g[G.herding] * 0.3;
  }
  // (a male's call heard by a rival: a holder goes for a male calling on his ground; a male without ground that reckons he
  // could win goes to challenge the caller for his, and one that could not keeps away from it)
  if (rival === null && a.rivalCaller !== null && tick - a.rivalT < ST(12)) {
    const c = a.rivalCaller; a.rivalCaller = null;
    if (c.alive && c !== a.partner) {
      if (a.ground !== null) { if (Math.hypot(c.x - a.ground.x, c.y - a.ground.y) < a.ground.r) { rival = c; rivalD = Math.hypot(c.x - x, c.y - y); } }
      else if (c.ground !== null && a.partner !== c) {
        if (power(a) >= power(c) * (1 - gapOf(sim, a))) { rival = c; rivalD = Math.hypot(c.x - x, c.y - y); }
        else { const gd = c.ground, dx = a.homeX - gd.x, dy = a.homeY - gd.y, dd = Math.hypot(dx, dy) || 1; if (dd < gd.r + 120) { a.homeX = Math.max(10, Math.min(w.width - 10, gd.x + dx / dd * (gd.r + 120))); a.homeY = Math.max(10, Math.min(w.height - 10, gd.y + dy / dd * (gd.r + 120))); } }
      }
    }
  }
  if (rival !== null && ((rival === a.nwRef && tick < a.nwUntil) || lettingGo(a, rival, tick))) rival = null;
  let uRival = rival !== null && e > 0.3 ? 0.3 + 0.4 * g[G.territory] : 0, rivalWhy = rival !== null && a.ground === null && rival.ground !== null ? 41 : 19;
  if (woo !== null && woo.state !== SHOW && woo.state !== BOUT && !(woo === a.nwRef && tick < a.nwUntil)) { const v = 0.35 + 0.3 * g[G.boldness]; if (v > uRival) { uRival = v; rival = woo; rivalWhy = 36; } }
  // (THE HERD MOVES OFF AFTER A KILL, round seven: one of its own killed by a hunter within its sight or hearing; and its alarm rises)
  let uOff = 0, uMing = 0;
  if ((T.moveOff > 0 || T.herdCycle > 0) && !hunter && sim.kills7 !== undefined) {
    if (defend !== null && T.herdCycle > 0) a.alarm = Math.min(1.5, a.alarm + 0.1 * Math.min(1, (tick - a.thought) / DS(5)));
    for (const ev of sim.kills7) { if (ev.lin !== a.lin || ev === a.offEv || tick - ev.tick > TPD / 2) continue; const dk = Math.hypot(ev.x - x, ev.y - y); if (dk > see + hear * 0.5) continue;
      a.offEv = ev; if (T.herdCycle > 0) a.alarm = Math.min(1.5, a.alarm + 0.5);
      if (T.moveOff > 0 && g[G.herding] > 0.2) { const ux = dk > 1 ? (x - ev.x) / dk : Math.cos(a.id), uy = dk > 1 ? (y - ev.y) / dk : Math.sin(a.id); a.offX = Math.max(4, Math.min(w.width - 4, ev.x + ux * 450)); a.offY = Math.max(4, Math.min(w.height - 4, ev.y + uy * 450)); if (T.routeCorner > 0 && w.island && !a.flies) offOwn(w, a, ev.x, ev.y, ux, uy); a.offUntil = tick + TPD * 0.75; a.hX = ev.x; a.hY = ev.y; a.hT = tick; sim.tally[a.k].movedOff++; tell(sim, a, EV.MOVED_OFF, ev.k); }
      break; }
    if (T.moveOff > 0 && tick < a.offUntil && Math.hypot(a.offX - x, a.offY - y) > 25) uOff = 0.5;
  }
  // (KEEP NEAR THE THREE-HORNS, round seven: a smaller plant eater that sees a big armed herd animal keeps near it)
  // (a gentle pull, below the pull of a mate and of its own herd: the herd drifts to the three-horns together, it does not leave its kind)
  if (T.mingle > 0 && smallPE && gB !== null && gD > 35 && !ready && uHerd < 0.1 && herdN >= 3) uMing = T.mingle * (0.12 + 0.06 * Math.min(1, (gD - 35) / 150));
  // (a hunter's scent on the ground where it stands, if its nose is good enough to catch it, makes it wary for a while)
  if (Bal.scent && !hunter && w.scentHunt[a.cell] * (0.15 + g[G.smell]) > T.scentWary) a.wary = tick + DS(12);
  a.uFear = uFear; a.uThirst = uThirst; a.uHunger = uHunger; a.uRest = uRest; a.uMate = uMate;
  // (a young hunter old enough to help, whose mother is on a hunt near by, goes with her: see "Young help hunt from")
  let helpT = null;
  if (T.youngHunt < 1 && hunter && !adult && a.grow >= T.youngHunt) { const m = a.momRef !== null ? a.momRef : a.famRef; if (m !== null && m.alive && (m.state === STALK || m.state === CHASE) && m.target !== null && m.target.alive && Math.hypot(m.x - x, m.y - y) < 250 && tick >= a.cool && a.wind > 0.3) helpT = m.target; }

  // (FINISH THE HUNT BEFORE SLEEPING, round seven: tiredness pulls less while it is on a hunt; the hunt's own time limit still ends it)
  if (T.huntFinish > 0 && sim.smart && hunting && prey !== null && prey === prevT) { const r0 = uRest + (st === REST ? 0.16 : 0); uRest *= 1 - 0.5 * T.huntFinish; if (r0 > uHunger + 0.4 && uRest + (st === REST ? 0.16 : 0) <= uHunger + 0.4) sim.tally[a.k].keptHunting++; }
  // -- the most urgent wins (what it is already doing gets a little extra, so it does not dither) --
  const keep = 0.08;
  let u = 0.1, ch = 0, v;
  v = uFear + (st === FLEE || st === FIGHT ? keep : 0); if (v > u && v > 0.2) { u = v; ch = 1; }
  v = uThirst + (st === TO_WATER || st === DRINK ? keep * 2 : 0); if (v > u) { u = v; ch = 2; }
  v = uRest + (st === REST ? keep * 2 : 0); if (v > u) { u = v; ch = 3; }
  // (a hunter on a stalk or a chase does not lie down for a nap in the middle of it)
  // (round twenty-one, "Starving raptors go to the last herd with young": one that walked to a herd and has the young or weak one it came for in its sights
  // wants it as one already on the hunt does, over sleeping the day away (measured: arrived, they lay down again, the walk begun in place of day sleep))
  v = uHunger + ((hunting && prey !== null) || (ehGo && prey !== null && edgeTarget(sim, a, prey) && (prey.eats & (B_MEAT | B_FISH)) === 0) ? 0.4 : st === GRAZE || st === TO_FOOD || st === FEED || st === FISHING ? keep : 0); if (v > u && !lieUp) { u = v; ch = 4; }
  v = uMate + (st === COURT ? keep : 0); if (v > u && !lieUp) { u = v; ch = 5; }
  v = uKin; if (v > u) { u = v; ch = 6; }
  v = uHerd; if (v > u && !lieUp) { u = v; ch = 7; }
  v = uRival + (st === RIVAL ? keep : 0); if (v > u && !lieUp) { u = v; ch = 8; }
  v = uOff + (a.why === WHY_MOVE_OFF ? keep : 0); if (v > u && uOff > 0) { u = v; ch = 10; }
  v = uMing + (a.why === WHY_MINGLE ? keep : 0); if (v > u && uMing > 0 && !lieUp) { u = v; ch = 11; }
  // (round eighteen, "Full hunters lie up": lying up, worth more the fuller it is; never before fear, thirst, a mate, its young or nest,
  // nor in the middle of a hunt; it holds a little extra once lying, as anything it is already doing)
  // (round eighteen, the small kinds: on its way well away from raptors, or from where its family was killed; and away from a crowd of its kind)
  if (uAway > 0) { v = uAway + (prevWhy === WHY_SLIP_AWAY || prevWhy === WHY_LEAVE ? keep : 0); if (v > u) { u = v; ch = 13; } }
  // (round nineteen: never before its young or its nest: watched, a duck-bill by its nest went to and fro between guarding it and walking off)
  if (uWary > 0) { v = uWary + (prevWhy === WHY_WARY ? keep : 0); if (v > u && ch !== 6) { u = v; ch = 15; } }
  if (uSpread > 0) { v = uSpread + (prevWhy === WHY_SPREAD ? keep : 0); if (v > u && ch !== 6) { u = v; ch = 14; } }
  if (fullK > 0 && !hunting && helpT === null && ch !== 1 && ch !== 2 && ch !== 5 && ch !== 6) { v = LIE_U * fullK + (prevWhy === WHY_LIE_UP || prevWhy === WHY_TO_LIE ? keep : 0); if (v > u) { u = v; ch = 12; } }
  // (round twenty, "Raptors seek their own": alone, it goes to where it last saw or heard others of its kind, the longer alone the keener)
  let uJoin = 0;
  if (joinOn && a.loneT >= 0 && tick - a.kinT < 2 * TPD && Math.hypot(a.kinX - x, a.kinY - y) > HERD_R * 0.5 && !(a.kinG !== null && a.kinG === a.noJoinG && tick - a.noJoinT < 2 * TPD)) uJoin = Math.min(1, T.raptorJoin) * (0.12 + 0.33 * smooth01((tick - a.loneT) / (TPD / 2)));
  // (ROUND TWENTY-TWO, RAPTORS KEEP WITH THEIR PACK. Watched, most of a raptor's time alone was time apart from its own pack, still alive and near:
  // it had slept, eaten or lain up where the pack was not, and went back only when that was all it had to do. Now, apart from its pack and knowing
  // where it is, it wants to go back the more the longer apart and the farther, and more again when it would lie down to sleep or rest full: it goes
  // to its pack to lie down (nearly as much as it wants to lie down), unless worn out)
  let backPk = false;
  if (pkN > 0 && joinOn && a.loneT >= 0 && tick - a.kinT < 2 * TPD && a.kinG !== null && a.kinG === (a.ground !== null ? a.ground : a.grp)) {
    const dK = Math.hypot(a.kinX - x, a.kinY - y);
    if (dK > HERD_R * 0.5) {
      const lie = Math.max(sleepy || a.tired > 0.5 ? uRest : 0, LIE_U * fullK) * (1 - smooth01((a.tired - 0.85) / 0.12));
      const uK = Math.min(0.95, pkN * ((0.15 + 0.25 * smooth01((tick - a.loneT) / (TPD / 4))) * (0.6 + 0.4 * smooth01((dK - HERD_R) / (3 * HERD_R))) + 0.9 * lie));
      if (uK > uJoin) { uJoin = uK; backPk = true; } } }
  if (uJoin > 0 && !hunting) { v = uJoin + (prevWhy === WHY_JOIN || prevWhy === WHY_GROUP_UP ? keep : 0); if (v > u && ch !== 6) { u = v; ch = 16; } }
  // (ROUND TWENTY-THREE, "A starving raptor goes to its pack first" (`packFirst`), the game's maker: "Its pack first when it knows where they are and they
  // are near, then food". Before this, hunting and the walk to the last herd with young came before going back to its own in every choice, and a starving one
  // wanted food more than company. Now a starving raptor (`sv`: from half empty, all of it at four fifths) apart from its own pack, that knows where the pack
  // is, sets out to it before a hunt of its own or a walk to a herd. "Near" is a weight, not a line: all of it within 2 x HERD_R of where it last saw them,
  // falling smoothly to nothing at 8 x HERD_R (times the number, at most 2). It weighs it an eighth of a day at a time (a roll of sv x near), not at every
  // look, and once set on it keeps going for a quarter of a day, while it still knows where they are. Danger, thirst and its own young come first; a hunt it
  // has begun and a meal it is eating it finishes first; worn out it lies down where it is, and
  // once lying down it sleeps till it is fairly rested, not walking off and lying down again every few minutes as the tiredness crosses the line)
  let pfGo = false;
  if (T.packFirst > 0 && joinOn && a.loneT >= 0 && tick - a.kinT < 2 * TPD && a.kinG !== null && a.kinG === (a.ground !== null ? a.ground : a.grp) && !hunting && st !== FEED) {
    const dK = Math.hypot(a.kinX - x, a.kinY - y), sv = smooth01((hunger - 0.5) / 0.3);
    if (dK > HERD_R * 0.5 && sv > 0) {
      if (tick >= a.pfUntil && tick - a.pfRoll >= TPD / 8) { const pf = Math.min(2, T.packFirst), near = 1 - smooth01((dK - 2 * HERD_R * pf) / (6 * HERD_R * pf)); a.pfRoll = tick;
        if (near > 0 && rng.next() < sv * near) { a.pfUntil = tick + TPD / 4; sim.tally[a.k].packFirst = (sim.tally[a.k].packFirst || 0) + 1; } }
      pfGo = tick < a.pfUntil && ch !== 1 && ch !== 2 && ch !== 6 && !(ch === 3 && (a.tired > 0.95 || (st === REST && a.tired > 0.6))); } }
  if (pfGo && !(T.smellFirst > 0 && a.k === RAPTOR_K && ch === 4 && carc !== null)) { ch = 16; backPk = true; }
  // (ROUND TWENTY-FIVE, "A pack goes together" (`packTogether`), the game's maker: "They really shouldn't ever be solo in the first place". Counted
  // on main (apart25.mjs, 18 islands, three years each), a grown raptor was alone about a tenth of its days; a quarter of that time began at a
  // body: it went off to one alone, or stayed eating at one while its pack walked on (the rest: it fled, 22%; it grew up and left, 17%; its
  // pack mates were killed, 11%; water, a mate or a nest, about 1%). Now a grown raptor with nothing pressing (no danger, thirst, hunger,
  // mate, young or rival of its own, not in a hunt, not worn out far from it) whose pack mate is on its way to water or a body goes with it,
  // and one whose pack mate is drinking or eating stays by it until it is done: they go together and come away together. A pack truly gone it
  // still goes to find, as before)
  // (round twenty-six: as a dial, between 0 and 1 the pull to go with its pack weighs against what it would do of its own, from nothing at 0 to all of it at 1)
  if (ptB !== null && !hunting && PT_CH[ch] === 1 && !(a.tired > 0.9 && ptD > PT_NEAR * 2) && (T.packTogether >= 1 || PT_U * T.packTogether / (1 - T.packTogether) > u)) ch = 17;
  // (ROUND TWENTY-SIX, "A raptor that ran goes back to its pack". Counted on main (round twenty-five): running from a bigger hunter, mostly at a body, began
  // a fifth of a raptor's time alone; it ran, came back to the body, ran again, its pack elsewhere. Now one that ran from a bigger hunter, once the danger
  // is past, goes straight to its pack: where it sees them, else where it last saw them (or heard them), for up to FB_T; the body it ran from is worth
  // nothing to it meanwhile (above) unless its pack is there. Danger, thirst and its young come first, and a starving one may still go for food. It
  // ends when it is back with them (within 65 m), or it reaches where they were and they are not there (the old rules then look for them))
  let fbX = 0, fbY = 0;
  if (fbN > 0 && tick - a.fbT < FB_T && !hunting) {
    if (pmNear > 0) a.fbT = -1e9;
    else { const seen = tick - a.pkT < 2 * TPD, heard = !seen && myPk26 !== null && a.kinG === myPk26 && tick - a.kinT < 2 * TPD;
      if (seen || heard) { fbX = seen ? a.pkX : a.kinX; fbY = seen ? a.pkY : a.kinY; }
      if ((seen || heard) && threat === null && Math.hypot(fbX - x, fbY - y) > HERD_R * 0.5) { v = Math.min(1, fbN) * FB_U + (prevWhy === WHY_FLED_BACK ? keep : 0); if (v > u && ch !== 1 && ch !== 2 && ch !== 6) { u = v; ch = 19; } }
      else if (prevWhy === WHY_FLED_BACK) a.fbT = -1e9; } }
  // (round twenty-six, "The pack gathers before it starts": a pack mate that called it to gather, keener the hungrier; it comes to the one that called)
  if (a.gaBy !== null && !hunting) { const c = a.gaBy, p = a.gaP;
    if (T.packGather > 0 && c.alive && p !== null && p.alive && c.why === WHY_GATHER && c.gaP === p && tick - a.gaT < GA_MAX && tick >= a.cool) { v = Math.min(1, T.packGather) * (0.45 + 0.5 * hunger) + (prevWhy === WHY_GATHER_JOIN ? keep : 0); if (v > u && ch !== 1 && ch !== 2 && ch !== 6) { u = v; ch = 18; } }
    else a.gaBy = null; }
  // (ROUND TWENTY-SIX, "A pack makes a show at a fed mid hunter", the game's maker's choice: "A pack of three or more makes a show at a fed mid hunter at a
  // body, and it gives way". Before this a pack at a body by a fed bigger hunter waited for it to leave or slipped in, and ran when it came near. Now a
  // hungry raptor with its pack about it, by a body a bigger hunter is at, may stand and make a show at that hunter, the likelier the more raptors stand
  // with it and the smaller and fuller the hunter (showOdds): it rolls for it now and then, and one of its pack already making the show it joins at
  // once. It goes up close, faces the hunter and stands tall (it does not strike). Never at a tyrant, or at a hunter away from a body. A hunter
  // that has turned on them, or another danger pressing, ends it: they run as before, and they do not
  // try that hunter again for an eighth of a day)
  // (round twenty-six, "A pack cuts one out of a herd": the one going round the herd, and those holding back for it, keep to it while it lasts
  // (DRIVE_MAX): only danger, thirst or its young take it off; a body it smells or other prey wait)
  if (T.cutOut > 0 && ch !== 1 && ch !== 2 && ch !== 6 && a.role !== 0 && lurking(a) && a.target !== null && a.target.alive && (a.state === STALK || a.state === CHASE) && a.drBy !== null && tick - a.drBy.drT < DRIVE_MAX) { a.thinkAt = tick + ST(2); return; }
  // (and one calling its pack to gather keeps at it until they come, it gives up (GA_MAX) or something presses: danger, thirst, its young, or
  // other food: a body, or prey it would take now (then feed weighs the prey again with those come))
  if (T.packGather > 0 && prevWhy === WHY_GATHER && ch !== 1 && ch !== 2 && ch !== 6 && (ch !== 4 || (gaB === null && carc === null && !(prey !== null && preyS > bar))) && a.gaP !== null && a.gaP.alive && tick - a.gaT <= GA_MAX && gather(sim, a, a.gaP)) return;
  // (round twenty-eight: this pack's meeting with that hunter at its body, kept while they are near each other)
  const mt = T.packBold > 0 && shN > 0 && shB !== null && myPk26 !== null && bodyOf(sim, shB) !== null ? meetOf(sim, shB, myPk26) : null;
  let shGo = null;
  if (shN > 0 && shB !== null && ch !== 2 && ch !== 6 && st !== CROSS && !(ch === 1 && threat !== null && threat !== shB) && shB.why !== WHY_GAVE_PACK && !(shB.state === FIGHT && shB.why === WHY_TURN_PACK) && !(shB.sgWin === false && tick - shB.sgT < SHOW_NO)) {
    const h = shB, n = 1 + shM;
    if ((a.shOf === h && prevWhy === WHY_PACK_SHOW && tick - a.shT < SHOW_MAX) || shJoin === h) shGo = h;
    // (ROUND TWENTY-EIGHT, "A pack's boldness grows with its size" (`packBold`): how bold the pack is against its one draw for this meeting, so it does not
    // change its mind from look to look; once a hunter has held its body against so many, they try that one again only when they are more)
    else if (T.packBold > 0) { if (mt !== null && hunger > SHOW_HUNGER && n > mt.lost && mt.u < Math.min(1, shN) * ((1 - T.packBold) * showOdds(sim, h, n) + T.packBold * packBoldness(sim, h, n))) { shGo = h; if (prevWhy !== WHY_PACK_SHOW) sim.tally[a.k].shows++; } }
    else if (hunger > SHOW_HUNGER && tick - a.shRoll > SHOW_AGAIN) { const hb = bodyOf(sim, h);
      if (hb !== null && Math.hypot(hb.x - x, hb.y - y) < SHOW_SEE) { a.shRoll = tick; const p = Math.min(1, shN) * showOdds(sim, h, n);
        if (p > 0 && (p >= 1 || rng.next() < p)) { shGo = h; sim.tally[a.k].shows++; } } }
    if (shGo !== null) { ch = 21; a.pkN = n; } }
  // (ROUND TWENTY-SEVEN, "Young fishers keep near the water" (`youngWater`), the game's maker's pick: a young fisher with no mother to follow, farther than YF_NEAR
  // metres' walk from water it could be safe in, wants to go back to it, the more the farther off it is)
  if (T.youngWater > 0 && a.k === FISHER_K && w.island && a.momRef === null && !inWat && ch !== 1 && ch !== 2 && ch !== 6 && st !== CROSS) { const yk = youngOf(a);
    if (yk > 0) { const W0 = w.wade(), M = W0.inTo(YF_DEEP, a.m), f = W0.at(M, x, y);
      if (f < W0.NO && f > YF_NEAR * (prevWhy === WHY_BY_WATER ? 0.5 : 1)) { v = T.youngWater * yk * (0.2 + 0.35 * smooth01((f - YF_NEAR) / YF_FAR)) + (prevWhy === WHY_BY_WATER ? keep : 0); if (v > u) { u = v; ch = 22; } } } }
  if (helpT !== null && (ch === 0 || ch === 4 || ch === 6 || ch === 7)) ch = 9;
  // (a crossing or a journey to new ground is finished before anything but danger, thirst or real hunger)
  if (st === CROSS && ch !== 1 && !(ch === 2 && uThirst > 0.7) && !(ch === 4 && hunger > 0.7) && tick < a.until) { a.thinkAt = tick + ST(6); return; }

  thinkChoose(sim, a, T, g, w, tick, rng, adult, see, nose, e, hunger, PB, st, hunting, prevT, prevFood, K, ehTired, hunter, canHunt, fullK, ready, herd0,
    packK, x, y, coverOn, myS, lead, keepClear, keepR, tdB, packN, gPrey, gS, hPrey, hS, threat, threatD, prey, preyS, mate, hx, hy, runner, rival,
    nearD, nearX, nearY, cx, cy, gB, gD, momY, yx, yy, yn, momS, standMate, hideMe, ptB, fbN, wyND, wyNA, crX, crY, tdPick, pullN, awayOn, slowNear,
    carc, carcD, raid, hunt19, wd, cellsToWater, uFear, stand, whyFear, aside, dareLeave, dareK, dareBy, joinT, dry, uThirst, sleepy, uRest, whyRest,
    lieUp, uHunger, bar, heard, uMate, bg, bgD, bgGo, heardF, uKin, kin, youngK, uHerd, whyHerd, rivalWhy, helpT, u, ch, backPk, pfGo, fbX, fbY, shGo);
}
// (last part: it does it)
function thinkChoose(sim, a, T, g, w, tick, rng, adult, see, nose, e, hunger, PB, st, hunting, prevT, prevFood, K, ehTired, hunter, canHunt, fullK, ready, herd0, packK,
  x, y, coverOn, myS, lead, keepClear, keepR, tdB, packN, gPrey, gS, hPrey, hS, threat, threatD, prey, preyS, mate, hx, hy, runner, rival, nearD,
  nearX, nearY, cx, cy, gB, gD, momY, yx, yy, yn, momS, standMate, hideMe, ptB, fbN, wyND, wyNA, crX, crY, tdPick, pullN, awayOn, slowNear, carc,
  carcD, raid, hunt19, wd, cellsToWater, uFear, stand, whyFear, aside, dareLeave, dareK, dareBy, joinT, dry, uThirst, sleepy, uRest, whyRest, lieUp,
  uHunger, bar, heard, uMate, bg, bgD, bgGo, heardF, uKin, kin, youngK, uHerd, whyHerd, rivalWhy, helpT, u, ch, backPk, pfGo, fbX, fbY, shGo) {
  a.target = null; a.food = null; a.threat = null; a.thinkAt = tick + ST(4) + (a.id & 1);
  // (round twenty-seven, "Hunted, a young fisher wades in": in the water, it stays there a while after it last had a hunter near)
  if (a.inW > 0 && a.k === FISHER_K && ch !== 1 && tick < a.inWT + IN_STAY && w.wade().depth(x, y) > 0 && !(ch === 2 && dry > 0.8)) { a.state = IDLE; a.why = WHY_IN_WATER; stop(a); a.thinkAt = tick + ST(3); return; }
  // (and once the hunter has gone it comes out to rest or stand about: it does not live in the water)
  if (a.inW > 0 && (ch === 0 || ch === 3 || ch === 12 || ch === 15) && w.wade().depth(x, y) > 0) { const W0 = w.wade(), p = W0.on(W0.out(a.m), x, y, 1e9); if (p !== null) { a.state = WANDER; a.tx = p[0]; a.ty = p[1]; a.pace = WALK; a.why = a.k === FISHER_K ? WHY_COME_OUT : WHY_TOO_DEEP; a.thinkAt = tick + ST(6); return; } }
  switch (ch) {
    case 1:
      if (T.youngWade > 0 && threat !== null && a.k === FISHER_K && w.island && (threat.eats & B_MEAT) !== 0 && wadeIn(sim, a, threat, threatD, T.youngWade)) break;
      // (round eight, MOTHERS STAND AT THE YOUNG ONE'S SIDE: a hunter after her young, or close by them: she goes to the side of
      // the young one it is after (or the nearest to it), on the hunter's side, and stands there facing it; she does not walk
      // toward it. The young one keeps behind her)
      if (joinT !== null && threat === joinT) { standWith(sim, a, standMate, joinT); break; }
      if (threat !== null && (threat.eats & B_MEAT) !== 0 && (T.standBy > 0 || T.sizeUp > 0) && standBy(sim, a, threat, momS)) break;
      // (BIGGER HUNTERS TAKE A KILL, with its number above 0: a smaller hunter of another kind coming to a carcass this one
      // is by is driven off with a show of size, not fought: it gives way and keeps off that carcass)
      if (stand && threat !== null && T.killRatio > 0 && (threat.eats & B_MEAT) !== 0 && threat.k !== a.k && threat.m < a.m * T.killRatio && threat.food !== null && threat.food.meat !== undefined && (threat.state === TO_FOOD || threat.state === FEED) && Math.hypot(threat.food.x - x, threat.food.y - y) < 80) { driveOne(sim, a, threat, threat.food); a.state = IDLE; a.thinkAt = tick + ST(1); }
      else if (stand && threat !== null) { a.state = FIGHT; a.target = threat; a.why = whyFear; a.thinkAt = tick + ST(2);
        // (WARN BEFORE STRIKING, with the switch on: unless it is struck, or its young or herd are hunted, it makes a show first)
        if (T.warnFirst > 0 && whyFear !== 21 && !provoked(sim, a, threat)) { if (a.warnOf !== threat) { a.warnOf = threat; a.warnT = tick; sim.tally[a.k].warnings++; tell(sim, a, EV.WARNED, threat.k, 0, threat.id);
            // (round twelve, with "Give way" on: a meat eater shown at takes it in at once, so it can turn away before the blows, not
            // walk on into them until its own next look round)
            if (T.giveWay > 0 && (threat.eats & B_PREY) !== 0 && threat.k !== a.k) { threat.thinkAt = tick; wake(sim, threat); } }
          a.why = WHY_WARN; } else a.warnOf = null; }
      // (round ten, RUN FOR COVER: a small animal runs for the nearest cover from a hunter near it and lies low there; it bolts only when
      // a hunter is right on it)
      // (round eighteen, "Small kinds get farther away": a raptor not close, not after it and not coming at it from near by: it slips away
      // rather than lie low beside it, also from one hunting another of its kind (the first try kept lying low then, and they still hid
      // within 150 m of raptors a third of their last two days))
      else if (awayOn && threat !== null && threat.k === RAPTOR_K && threatD > AWAY_CLOSE && !(threat.target === a && (threat.state === STALK || threat.state === CHASE)) && !(threatD < AWAY_COMING && comingAt(threat, a, threatD)) && !slowNear && slipFrom(sim, a, threat, threatD)) {}
      // (round eighteen, "Small kinds get farther away": once a raptor has singled it out (stalking or chasing it), one that is the faster
      // of the two runs at once rather than lie low until the raptor is on it (a slower one, an egg thief, still lies low: tried, more of
      // them were killed). Main's record: their last run began with the raptor a median
      // 13 m off; and over a year raptors lost a hider about once for every ninety times a small kind lay low)
      else if (threat !== null && hideMe && (threat.eats & B_MEAT) !== 0 && !(threat.target === a && threat.state === CHASE && threatD < 15 + 2 * threat.reachD) && !(awayOn && threat.k === RAPTOR_K && threat.target === a && (threat.state === STALK || threat.state === CHASE) && a.vtop * a.slow > threat.vtop * threat.slow) && toCover(sim, a, threat, prevWhy)) {}
      else if (keepClear && threat !== null) {
        // (a danger that is not after it, and it is too close: it walks off to a safe distance, it does not bolt)
        const dd = threatD || 1; a.state = WANDER; a.tx = Math.max(4, Math.min(w.width - 4, x + (x - threat.x) / dd * keepR * 1.2)); a.ty = Math.max(4, Math.min(w.height - 4, y + (y - threat.y) / dd * keepR * 1.2));
        // (round twelve, "Give way to a stronger hunter": out of its way, not ahead of it. Watched on seed 1001: a mid hunter walking off from a
        // tyrant walked straight on, the way the tyrant was going, and was caught up and struck again and again. One that gives way to a
        // hunter on the move steps aside from its course, to the side it is already on)
        if (aside && threat.v > 0.3) { const hx = threat.vx / threat.v, hy = threat.vy / threat.v, sd = hx * (y - threat.y) - hy * (x - threat.x) >= 0 ? 1 : -1;
          a.tx = Math.max(4, Math.min(w.width - 4, x - hy * sd * keepR * 1.2 + (x - threat.x) / dd * keepR * 0.3)); a.ty = Math.max(4, Math.min(w.height - 4, y + hx * sd * keepR * 1.2 + (y - threat.y) / dd * keepR * 0.3)); }
        a.pace = TROT; a.why = WHY_KEEP_CLEAR; a.thinkAt = tick + ST(3); if (st !== WANDER || prevWhy !== WHY_KEEP_CLEAR) sim.tally[a.k].keepClear++;
        if (dareLeave) { a.why = WHY_DARE_LEAVE; a.drX = prevFood.x; a.drY = prevFood.y; a.drT = tick; if (prevWhy !== WHY_DARE_LEAVE) sim.tally[a.k].dareLeft++; } }
      // (YOUNG STAY WITH THE HERD, round seven: a young one runs to its mother, or the middle of its herd, most times; and a mother
      // puts herself between the hunter and her young)
      else if (threat !== null && youngK > 0 && (threat.eats & B_MEAT) !== 0 && (a.momRef !== null && a.momRef.alive || pullN >= 2) && rng.next() < 0.9 * youngK) {
        const m = a.momRef !== null && a.momRef.alive && Math.hypot(a.momRef.x - x, a.momRef.y - y) < 300 ? a.momRef : null; a.state = HERD; a.tx = m !== null ? m.x : hx; a.ty = m !== null ? m.y : hy; a.pace = FLAT; a.why = m !== null ? WHY_TO_MOTHER : WHY_TO_HERD; a.thinkAt = tick + ST(2); a.threat = threat;
        if (prevWhy !== a.why) sim.tally[a.k].toMother++; }
      else if (threat !== null && momY && yn > 0 && (threat.eats & B_MEAT) !== 0 && threatD > 14) {
        const cx = yx / yn, cy = yy / yn, dd = Math.hypot(threat.x - cx, threat.y - cy) || 1; a.state = HERD; a.tx = cx + (threat.x - cx) / dd * 22; a.ty = cy + (threat.y - cy) / dd * 22; a.pace = TROT; a.why = WHY_BETWEEN; a.thinkAt = tick + ST(2);
        if (prevWhy !== WHY_BETWEEN) sim.tally[a.k].between++; }
      // (ROUND TWENTY-SIX, "A raptor that runs hides in cover", the game's maker: "the raptor can try to hide if there is good bushes nearby, rather than
      // running far off". A grown raptor running from a bigger hunter runs for cover as the small kinds do (round ten's "Run for cover": brush hides a raptor,
      // 0.7 m tall, as it does them): into the best cover within three 20 m squares on its side of the hunter, and lies still there. It bolts only when the
      // hunter is right on it. A hunter that loses sight of it there gives it up (round ten); one that still smells it close finds it)
      else if (threat !== null && T.rapHide > 0 && coverOn && a.k === RAPTOR_K && a.grow >= 0.5 && (threat.eats & B_PREY) !== 0 && threat.k !== a.k && threat.m > a.m
        && !(threat.target === a && threat.state === CHASE && threatD < 15 + 2 * threat.reachD) && (T.rapHide >= 1 || (a.hdR === threat.id ? a.hdOK : (a.hdR = threat.id, a.hdOK = rng.next() < T.rapHide))) && toCover(sim, a, threat, prevWhy)) {
        if (prevWhy !== WHY_TO_COVER && prevWhy !== WHY_LIE_LOW) sim.tally[a.k].rapHides++; }
      else if (threat !== null) { a.state = FLEE; a.threat = threat; a.why = 6; a.thinkAt = tick + ST(2); a.memDx = threat.x; a.memDy = threat.y; a.memDt = tick;
        // (A WARNING CALL: a herd animal that has just noticed a hunter calls, unless a herd mate close by just has)
        if (st !== FLEE && T.callsADay > 0 && g[G.herding] > 0.2 && (threat.eats & B_MEAT) !== 0 && !warnedNear(sim, a)) makeCall(sim, a, CALL_WARNING, threat); }
      else { a.state = FLEE; a.threat = runner.threat; a.why = 7; a.thinkAt = tick + ST(3); }
      // (round twenty-six, "A raptor that ran goes back to its pack": it runs, keeps clear of or hides from a bigger hunter: when, and the body it was at or going to)
      if (fbN > 0 && threat !== null && (threat.eats & B_PREY) !== 0 && threat.k !== a.k && threat.m > a.m && (a.state === FLEE || a.why === WHY_KEEP_CLEAR || a.why === WHY_TO_COVER || a.why === WHY_LIE_LOW)) {
        a.fbT = tick; const fc = prevFood !== null && prevFood.meat !== undefined ? prevFood : a.trip; if (fc !== null && fc !== undefined) a.fbC = fc; }
      break;
    case 2:
      if (cellsToWater <= (w.island ? 0.4 : 1.5)) { a.state = DRINK; a.why = 2; a.memWx = x; a.memWy = y; a.memWt = tick; }
      // (on the island: down the land file's drink map, the way on foot to the nearest water, as its route)
      else if (w.island && !a.flies && w.waterRoute(x, y, a.m, sim.T.routeCorner > 0) !== null) { const r = w.waterRoute(x, y, a.m, sim.T.routeCorner > 0), p = r[r.length - 1]; a.state = TO_WATER; a.tx = p[0]; a.ty = p[1]; a.why = 2; a.route = r; a.routeX = p[0]; a.routeY = p[1]; a.routeK = 0; }
      else {
        // (water it can sense, or water it remembers, or else it searches)
        const near = wd.near[a.cell], reach = (70 + see * 0.6 + nose) / CELL;
        if (near >= 0 && cellsToWater < reach) { a.state = TO_WATER; a.tx = (near % w.W + 0.5) * CELL; a.ty = (((near / w.W) | 0) + 0.5) * CELL; a.why = 2; }
        else if (a.memWx >= 0 && tick - a.memWt < TPD * 20 * (0.3 + 3 * g[G.memory]) && w.isWater(w.water().near[w.cellAt(a.memWx, a.memWy)])) { a.state = TO_WATER; a.tx = a.memWx; a.ty = a.memWy; a.why = 23; }
        else if (near >= 0) { a.state = TO_WATER; const k = 0.5 + 0.5 * rng.next(); a.tx = x + ((near % w.W + 0.5) * CELL - x) * k + (rng.next() - 0.5) * 240; a.ty = y + ((((near / w.W) | 0) + 0.5) * CELL - y) * k + (rng.next() - 0.5) * 240; a.why = 2; a.thinkAt = tick + ST(10); }
      }
      a.pace = TROT;
      // (WEIGH DANGER BEFORE SETTING OUT: danger at the water it is going to: other water in reach, or it waits, unless thirst leaves no choice)
      if (T.dangerAhead > 0 && nDz > 0 && (a.state === DRINK || a.state === TO_WATER)) {
        const tol = Math.max(0, Math.min(1, (dry - 0.6) / 0.3)), z = a.state === DRINK ? dangerAt(x, y) : dangerAt(a.tx, a.ty);
        if (z * T.dangerAhead * (1 - tol) > 0.4) {
          const alt = saferWater(sim, a, Math.max(4, Math.min(14, Math.round((70 + see * 0.6 + nose) / CELL))), T.dangerAhead * (1 - tol)), Y = sim.tally[a.k];
          if (alt >= 0) { if (prevWhy !== WHY_OTHER_WATER) Y.avoidWater++; a.state = TO_WATER; a.tx = (alt % w.W + 0.5) * CELL; a.ty = (((alt / w.W) | 0) + 0.5) * CELL; a.why = WHY_OTHER_WATER; }
          else { if (st !== IDLE || prevWhy !== WHY_WAIT_WATER) Y.waitWater++; a.state = IDLE; a.why = WHY_WAIT_WATER; a.thinkAt = tick + ST(8); }
        }
      }
      break;
    // (round nineteen, "Full hunters leave the body": a full hunter that would rest or sleep walks off from the body first (watched: a tired
    // tyrant that had eaten its fill lay down 30 m from its kill to sleep the day, and the leaving never came))
    case 3: if (fullK > 0 && T.fullLeave > 0 && leaveBody(sim, a, fullK, pullN > 0 ? hx : -1, hy)) break;
      // (round twenty-one, "Starving raptors go to the last herd with young": a starving raptor would sleep the day away (it hunts by night) rather than go
      // anywhere; it goes, the hungrier the surer. Measured (ehwhy.mjs, seed 1001, a year): a quarter of the looks at raptors hungrier than half found
      // them sleeping by day, nearly all with such a herd in mind, a median 224 m off; and hardly any prowling, where the walk was first put)
      if (whyRest === WHY_DAY_SLEEP && hunter && T.herdGo > 0 && a.k === RAPTOR_K && a.grow >= 0.5 && herdGo(sim, a, hunger, nose)) break;
      if (st !== REST && toBed(sim, a)) break;
      a.state = REST; a.why = whyRest; a.thinkAt = tick + ST(5); break;
    case 4: feed(sim, a, hunger, carc, carcD, prey, preyS, raid, hx, hy, pullN, nose, cellsToWater, wd, hunting && prevT === prey, see, lead, myS, tdPick);
      // (round twenty-two, "Mid hunters feed as long as they dare": one that stays at a body with a risk about it, or a bigger hunter within 100 m, full
      // or not, says it dares, and looks up more often the nearer the risk is to its dare)
      if ((dareK >= 0.25 || dareBy) && (a.state === FEED || a.state === TO_FOOD) && a.food !== null && a.food.meat !== undefined && (a.why === 12 || a.why === 10)) { a.why = WHY_DARE_STAY; if (dareK > 0.5 && a.thinkAt > tick + ST(1)) a.thinkAt = tick + ST(1); }
      break;
    case 5:
      if (mate !== null) { a.state = COURT; a.target = mate; a.why = 13; a.pace = BRISK; }
      else if (heardF) { a.state = SEEK; a.why = WHY_TO_FEMALE; a.tx = a.fcallX; a.ty = a.fcallY; a.pace = BRISK; if (a.callGo !== a.fcallT) { a.callGo = a.fcallT; sim.tally[a.k].maleToCall++; } }
      else if (bgGo > 0) {
        a.state = SEEK;
        if (bgD > GROUND_R * 0.6 && T.groundsWay > 0) { roam(sim, a, x + (bg.x - x) * Math.min(1, 200 / bgD), y + (bg.y - y) * Math.min(1, 200 / bgD), 60); a.pace = WALK; a.why = bg.own === 2 ? WHY_TO_BORN : bg.own === 1 ? WHY_TO_MATES : WHY_DRIFT;
          if (prevWhy !== a.why) { sim.tally[a.k].toGround++; if (a.sex === 0) sim.tally[a.k].toGroundM++; if (prevWhy !== WHY_DRIFT && prevWhy !== WHY_TO_BORN && prevWhy !== WHY_TO_MATES && tick - a.toldGround > TPD * 2) { a.toldGround = tick; tell(sim, a, EV.TO_GROUND, bg.own || 0); } } }
        else if (bgD > GROUND_R * 0.6) { a.tx = bg.x; a.ty = bg.y; a.pace = BRISK; a.why = bgGo === 1 ? WHY_TO_GROUND : WHY_MALE_GROUND; if (prevWhy !== a.why) sim.tally[a.k].toGround++; }
        else { roam(sim, a, bg.x, bg.y, GROUND_R * 0.7); a.pace = STROLL; a.why = bgGo === 1 ? WHY_AT_GROUND_F : WHY_AT_GROUND_M; }
        a.thinkAt = tick + ST(6); }
      else if (heard) { a.state = SEEK; a.why = 37; a.tx = a.callX; a.ty = a.callY; a.pace = BRISK; if (a.callGo !== a.callT) { a.callGo = a.callT; sim.tally[a.k].wentToCall++; } }
      else { a.state = SEEK; a.why = 13; roam(sim, a, pullN > 0 ? hx : a.homeX, pullN > 0 ? hy : a.homeY, 160); }
      break;
    case 6:
      if (kin === 1) { a.state = FOLLOW; a.target = a.momRef; a.why = 14; a.pace = TROT; }
      else if (kin === 3) { a.state = FOLLOW; a.target = a.kid; a.why = 30; a.pace = TROT; }
      else if (kin === 4) { a.state = FOLLOW; a.target = a.famRef; a.why = 32; a.pace = TROT; }
      else if (kin === 5) { a.state = FOLLOW; a.target = a.partner; a.why = 33; a.pace = BRISK; }
      else if (kin === 8) { a.state = FOLLOW; a.target = a.sibRef; a.why = WHY_WITH_SIB; a.pace = BRISK; }   // (round twenty-six)
      else if (kin === 7) { a.state = SEEK; a.tx = bg.x; a.ty = bg.y; a.why = WHY_LAY_GROUND; a.pace = BRISK; }
      else { a.state = GUARD; a.tx = a.nest.x; a.ty = a.nest.y; a.why = 16; a.pace = BRISK; }
      break;
    case 7: a.state = HERD; a.why = whyHerd; if (pullN > 0) { a.tx = hx; a.ty = hy; } else { a.tx = a.homeX; a.ty = a.homeY; } a.pace = TROT; break;
    case 8: a.state = RIVAL; a.target = rival; a.why = rivalWhy; a.pace = TROT; a.thinkAt = tick + ST(3); break;
    case 10: a.state = WANDER; a.tx = a.offX; a.ty = a.offY; a.pace = TROT; a.why = WHY_MOVE_OFF; a.thinkAt = tick + ST(6); break;
    case 11: a.state = HERD; a.tx = gB.x + (x - gB.x) * 30 / gD; a.ty = gB.y + (y - gB.y) * 30 / gD; a.pace = WALK; a.why = WHY_MINGLE; a.thinkAt = tick + ST(6); break;
    case 12: if (!(T.fullLeave > 0 && leaveBody(sim, a, fullK, pullN > 0 ? hx : -1, hy))) lieUpAt(sim, a, pullN > 0 ? hx : -1, hy, wd, T.fullLeave > 0 ? awayOf(sim, a, fullK) : 0); break;
    case 13: a.state = HERD; a.tx = a.awX; a.ty = a.awY; a.why = a.awWhy; a.pace = WALK; a.thinkAt = tick + ST(4); break;
    case 15: waryOff(sim, a, pullN > 0 ? hx : -1, hy, wyND < wyNA); break;   // (round nineteen)
    case 17: { const b = ptB, goes = b.state === TO_WATER || b.state === TO_FOOD, gx = goes ? b.tx : b.x, gy = goes ? b.ty : b.y, dd = Math.hypot(gx - x, gy - y);   // (round twenty-five)
      const wet = b.state === TO_WATER || b.state === DRINK;
      if (dd > PT_NEAR) { a.state = HERD; a.tx = gx; a.ty = gy; a.pace = goes ? b.pace : TROT; a.thinkAt = tick + ST(3); a.why = wet ? WHY_PACK_WATER : WHY_PACK_BODY; }
      else { a.state = a.tired > 0.3 ? REST : IDLE; stop(a); a.thinkAt = tick + ST(4); a.why = wet ? WHY_PACK_DRINK : WHY_PACK_WAIT; }
      if (prevWhy !== a.why) sim.tally[a.k].packWent = (sim.tally[a.k].packWent || 0) + 1; break; }
    case 16: a.state = SEEK; a.tx = a.kinX; a.ty = a.kinY; a.pace = WALK; a.thinkAt = tick + ST(6);   // (round twenty)
      if (pfGo) a.why = WHY_PACK_FIRST; else if (backPk) { a.why = WHY_GROUP_UP; if (prevWhy !== WHY_GROUP_UP) sim.tally[a.k].groupUp++; } else { a.why = WHY_JOIN; if (prevWhy !== WHY_JOIN) sim.tally[a.k].joinGo++; } break;   // (round twenty-two: back to its pack)
    case 14: { const dd = Math.hypot(x - crX, y - crY), ux = dd > 1 ? (x - crX) / dd : Math.cos(a.id), uy = dd > 1 ? (y - crY) / dd : Math.sin(a.id);
      a.state = HERD; a.tx = Math.max(4, Math.min(w.width - 4, x + ux * SPREAD_D)); a.ty = Math.max(4, Math.min(w.height - 4, y + uy * SPREAD_D)); a.pace = WALK; a.why = WHY_SPREAD; a.thinkAt = tick + ST(6);
      if (w.island && (!w.canWalk(a.tx, a.ty, a) || w.stretchAt(a.tx, a.ty, a.m) !== w.stretchAt(x, y, a.m))) { const q = w.reachIn(w.cellAt(a.tx, a.ty), x, y, a.m); if (q !== null) { a.tx = q[0]; a.ty = q[1]; } else { a.tx = x; a.ty = y; } }
      if (prevWhy !== WHY_SPREAD) sim.tally[a.k].spreadOff++; break; }
    case 19: a.state = SEEK; a.tx = fbX; a.ty = fbY; a.pace = TROT; a.why = WHY_FLED_BACK; a.thinkAt = tick + ST(4); if (prevWhy !== WHY_FLED_BACK) sim.tally[a.k].fledBack++; break;   // (round twenty-six)
    case 18: { const c = a.gaBy, dd = Math.hypot(c.x - x, c.y - y);   // (round twenty-six: to the one that called it to gather, and stands by it)
      if (dd > GA_R * 0.6) { a.state = HERD; a.tx = c.x; a.ty = c.y; a.pace = TROT; } else { a.state = IDLE; stop(a); if (a.gaJ !== a.gaT) { a.gaJ = a.gaT; sim.tally[a.k].gatherJoined++; } }
      a.why = WHY_GATHER_JOIN; a.thinkAt = tick + ST(2); break; }
    case 21: { const h = shGo;   // (round twenty-six: the show; it goes up close in act, faces the hunter and stands tall; the hunter takes it in within a few seconds)
      if (prevWhy !== WHY_PACK_SHOW || a.shOf !== h) { a.shOf = h; a.shT = tick; rallyShow(sim, a); }
      a.state = FIGHT; a.target = h; a.warnOf = h; a.warnT = tick; a.why = WHY_PACK_SHOW; a.thinkAt = tick + ST(2);
      if (Math.hypot(h.x - x, h.y - y) < a.reachD + h.reachD + SHOW_GAP + 10 && h.thinkAt > tick + SHOW_WAIT) h.thinkAt = tick + SHOW_WAIT; break; }
    case 22: { const W0 = w.wade(), p = W0.on(W0.inTo(YF_DEEP, a.m), x, y, Math.max(20, W0.at(W0.inTo(YF_DEEP, a.m), x, y) - YF_NEAR * 0.4));   // (round twenty-seven)
      if (p === null) { a.state = IDLE; stop(a); break; }
      a.state = SEEK; a.tx = p[0]; a.ty = p[1]; a.pace = BRISK; a.why = WHY_BY_WATER; a.homeX = p[0]; a.homeY = p[1]; a.thinkAt = tick + ST(6); if (prevWhy !== WHY_BY_WATER) sim.tally[a.k].byWater++; break; }
    case 9: if (!(hunting && prevT === helpT)) { a.state = STALK; a.until = tick + ST(70); sim.tally[a.k].hunts++; sim.tally[a.k].youngJoined++; } a.target = helpT; a.why = 43; a.thinkAt = tick + ST(3); break;
    default:
      // nothing pressing: stand about, or stroll, keeping a body's length from the nearest herd mate
      if (st === CROSS && tick < a.until) { a.thinkAt = tick + ST(6); break; }
      a.why = e > 0.9 ? 22 : 0;
      if (nearD < a.len * 1.2 + 3) { a.state = WANDER; a.tx = x + (x - nearX) * 3 + (rng.next() - 0.5) * 20; a.ty = y + (y - nearY) * 3 + (rng.next() - 0.5) * 20; a.pace = STROLL; }
      else if (rng.next() < 0.3) { a.state = WANDER; roam(sim, a, pullN > 0 ? hx : a.homeX, pullN > 0 ? hy : a.homeY, 70); a.pace = STROLL; }
      else a.state = IDLE;
      a.thinkAt = tick + ST(6);
  }
  // (MALES CALL: once or more a day, when nothing more pressing than feeding or lying up in the day is going on, a grown
  // male fed well enough to breed stops and calls: a holder to hold his ground and draw females, a male of a kind that holds no ground to draw females)
  if (a.callsDue > 0 && (a.state === IDLE || a.state === WANDER || a.state === GRAZE || a.state === HERD || (a.state === REST && a.tired < 0.2 && !sleepy)) && e > T.callFed && a.water > 0.3) {
    a.callsDue--; const why = a.ground !== null ? CALL_GROUND : T.groundSize > 0 && g[G.territory] > HOLD_AT ? -1 : CALL_MATE;
    if (why >= 0) { makeCall(sim, a, why); a.state = CALLING; a.why = why === CALL_GROUND ? 39 : 40; a.until = tick + ST(3); a.thinkAt = tick + ST(3); a.target = null; a.food = null; }
  }
  // (round two, A READY FEMALE CALLS: a female ready to breed with no male in reach calls for one, as often as a male calls, when
  // nothing more pressing than feeding or walking is going on; grown fed males of her kind that hear it come (makeCall))
  if (ready && mate === null && T.femaleCalls > 0 && T.callsADay > 0 && tick - a.calledAt > TPD / T.callsADay && (a.state === IDLE || a.state === WANDER || a.state === GRAZE || a.state === HERD || a.state === SEEK) && a.water > 0.3) {
    makeCall(sim, a, CALL_FEMALE); a.state = CALLING; a.why = WHY_CALL_FEMALE; a.until = tick + ST(3); a.thinkAt = tick + ST(3); a.target = null; a.food = null; }
  // (a trip to a carcass goes on through a rest, a drink or a scare on the way, and ends when it is fed, when it turns to
  // other food (a hunt, its nose, prowling), or when a day has passed without it going back to a carcass)
  if (a.trip !== null) { if (a.food !== null && a.food.meat !== undefined) a.tripT = tick; else if (ch === 4 || ch === 9 || a.energy > 0.9 * a.eMax || tick - a.tripT > TPD) endTrip(sim, a, a.state === STALK || a.state === CHASE); }
  // (round nineteen, "Hungry raptors hunt": the body it passed over for danger, and the one it set off for and has now left for another)
  if (hunt19) { if (carcAvoid && carcRaw !== null) markTurned(a, carcRaw, tick);
    if (prevFood !== null && prevFood.meat !== undefined && prevFood.meat >= 1 && a.food !== prevFood && a.food !== null && a.food.meat !== undefined) markTurned(a, prevFood, tick); }
  if (PB) PROBE.think(a, { st, prevWhy, prevT, ch, u, canHunt, K, ehTired, hunger, prey, preyS, bar, tdPick, tdB, gPrey, gS, hPrey, hS, carc, carcD, carcFill, carcAvoid, carcRaw, packK, herd0, packN, fullK, lieUp, uHunger, uFear, uRest, uThirst, uMate, uKin, uHerd, threat });
  // (the run log: a hunt that think has ended without a kill; and what a hungry grown hunter did about being hungry)
  if (hunter) {
    const Y = sim.tally[a.k], ns = a.state, nowHunting = ns === STALK || ns === CHASE;
    // (round twenty-six: how a gather ended; a pack hunt's parts end with the hunt)
    if (prevWhy === WHY_GATHER && a.why !== WHY_GATHER && a.gaNoT !== tick) { if (nowHunting && a.target === a.gaP) Y.gatherStarted++; else Y.gatherEnded++; }
    if (a.role !== 0 && !nowHunting) { a.role = 0; a.drPh = 0; a.drBy = null; }
    else if (a.role === ROLE_CATCH && hunting && a.target !== prevT && a.target !== null) Y.cutOuts++;
    if (hunting && !nowHunting) Y.ends[ns === FLEE || ns === FIGHT ? END_DRIVEN : END_BROKE]++;
    else if (hunting && a.target !== prevT) Y.ends[END_BROKE]++;   // (it turned to other prey: the first hunt is over, a new one begun)
    // (round ten, "Not the same one again soon": it backed off from the one it was after, which stood its ground)
    if (hunting && !nowHunting && ch === 1 && ns !== FIGHT && prevT !== null && threat === prevT) { a.boffRef = prevT; a.boffT = tick; Y.backedOff++; }
    if (adult && e < 0.6) Y.hungry[nowHunting ? HUNGRY_HUNTING : (ns === TO_FOOD || ns === FEED) && a.food !== null && a.food.meat !== undefined ? HUNGRY_CARCASS : !canHunt ? HUNGRY_TIRED : prey === null ? HUNGRY_NOPREY : preyS <= bar ? HUNGRY_NOTWORTH : HUNGRY_OTHER]++;
  }
}
// (A BREEDING SEASON, with its number above 0: a female comes ready only when her young would hatch within that many days of
// the start of the wet season, mating, carrying and hatching counted)
export function inSeason(sim) {
  const T = sim.T; if (!(T.breedSeason > 0)) return true;
  // (LIFE clock: in years, the point of the year her young would hatch, from the start of the wet season)
  const hatch = (dayOfYear(sim.tick) / DPY + T.gravidYears + T.incubateYears - WET_STARTS) % 1;
  return (hatch + 1) % 1 < T.breedSeason;
}
// MOTHERS STAND AT THE YOUNG ONE'S SIDE (round eight). The game's maker chose "Mothers only stand and face the hunter at the young
// one's side (they do not walk toward it)", and asked why a mother between a hunter and her young did not make it safer. The
// whys found: nothing blocked a hunter, the mother went to the middle of all her young and only when afraid for herself, and the
// young stopped where it was caught. So: a hunter after one of her young is as pressing to her as one after her; she goes to that
// young one's side, on the hunter's side, and stands facing the hunter; a hunter cannot strike the young past her and must go
// round her, in her reach; a hunter weighs a mother standing guard as a bigger risk; and her young keeps behind her.
const YG = new Array(16).fill(null); let nYg = 0;
function standBy(sim, a, threat, momS) {
  const tick = sim.tick, T = sim.T;
  // (the young: a mother picks the one it is after, else her young nearest to it; a young one with its mother standing guard keeps behind her)
  if (a.guardBy !== null && a.guardBy.alive && a.guardBy.id === a.mom && tick - a.guardT < ST(8)) {
    const m = a.guardBy, dm = Math.hypot(m.x - a.x, m.y - a.y); if (dm > 60) return false;
    const ux = m.x - threat.x, uy = m.y - threat.y, ud = Math.hypot(ux, uy) || 1;
    a.state = HERD; a.tx = m.x + ux / ud * (m.reachD + a.reachD); a.ty = m.y + uy / ud * (m.reachD + a.reachD); a.pace = FLAT; a.why = WHY_BEHIND; a.thinkAt = tick + ST(2); a.threat = threat; return true;
  }
  if (!momS || nYg === 0) return false;
  const hunting = threat.state === CHASE || threat.state === STALK; let yg = null, yd = 1e9;
  for (let i = 0; i < nYg; i++) { const b = YG[i]; YG[i] = null; if (!b.alive) continue; const d = b === threat.target ? -1 : Math.hypot(b.x - threat.x, b.y - threat.y); if (d < yd) { yd = d; yg = b; } }
  if (yg === null || (!hunting && yd > 60)) return false;
  // (MOTHERS SIZE UP THE HUNTER: hopeless, she runs and lives to breed again, and her young runs too)
  if (T.sizeUp > 0 && sizeUp(sim, a, threat, false) < T.sizeBar) {
    a.state = FLEE; a.threat = threat; a.why = WHY_NO_CHANCE; a.thinkAt = tick + ST(2); yg.thinkAt = tick; wake(sim, yg);
    if (a.standOf !== threat) { a.standOf = threat; sim.tally[a.k].ranOff++; tell(sim, a, EV.RAN, threat.k, 0, threat.id); }
    return true;
  }
  const ux = threat.x - yg.x, uy = threat.y - yg.y, ud = Math.hypot(ux, uy) || 1, r = yg.reachD + a.reachD * 0.8, sx = yg.x + ux / ud * r, sy = yg.y + uy / ud * r;
  yg.guardBy = a; yg.guardT = tick; a.threat = threat;
  if (Math.hypot(sx - a.x, sy - a.y) > 5) { a.state = HERD; a.tx = sx; a.ty = sy; a.pace = hunting ? FLAT : TROT; a.why = WHY_STAND; a.thinkAt = tick + ST(1); }
  else { a.state = FIGHT; a.target = threat; a.warnOf = null; a.why = WHY_STAND; a.thinkAt = tick + ST(2); }
  if (a.standOf !== threat) { a.standOf = threat; sim.tally[a.k].stoodBy++; tell(sim, a, EV.STOOD, threat.k, 0, threat.id); }
  return true;
}
// MOTHERS SIZE UP THE HUNTER (round eight). The game's maker: "the hunter and the mom [ac]knowledge each other and they should size
// each other and the situation up. If it is a hopeless situation for the mom (they are a runner, or outnumbered) then they should
// run and live to create more babies. If they have a chance at making the hunter back down (They are a 3horn and it's 1 on 1, or
// they have some fighting ability and have some support form the herd), then the stand their ground and the hunter has to deal
// with them." Her chance against the hunter, as a number: how many blows her side would need to hurt it badly (four tenths of its
// health), against how many its side would need to kill her; above "A chance to stand" she stands. Hopeless whatever that says:
// she could simply outrun it (a runner: her defence is speed), or the hunters near it outnumber her side. Her side: herself and
// the grown herd mates within 60 of her that could hurt it. Her front guard counts with Blows by angle on.
const HN = new Array(12).fill(null), SM = new Array(12).fill(null); let nHn = 0, nSm = 0;
// (round twelve, "Give way to a stronger hunter": the stronger hunters of other kinds it noticed this think, for the carcasses)
const SH = new Array(8).fill(null); let nSh = 0;   // (round twenty: SHK, how much of a danger each is, by huntWeigh)
function sizeUp(sim, a, h, quick) {
  const T = sim.T;
  if (a.vtop * a.slow >= 0.95 * h.vtop * h.slow) return 0;
  let nH = 1, theirs = T.wound * h.strike / a.tough;
  if (!quick) for (let i = 0; i < nHn; i++) { const o = HN[i]; if (o === h || !o.alive || o.lin !== h.lin || Math.abs(o.x - h.x) + Math.abs(o.y - h.y) > 160) continue; nH++; theirs += T.wound * o.strike / a.tough; }
  let nS = 1, ours = T.wound * a.strike / h.tough, side = a.strike;
  if (!quick) for (let i = 0; i < nSm; i++) { const o = SM[i]; if (!o.alive || o.lin !== a.lin) continue; const hit = T.wound * o.strike / h.tough; if (hit < 0.04) continue; nS++; ours += hit; side += o.strike; }
  if (!quick) { a.sideStrike = side; a.sideN = nS; }
  if (nH > nS) return 0;
  if (a.frontK !== 1) theirs *= a.frontK; else if (T.angles > 0) theirs *= 1 - guardOf(T, a.k) * Math.min(1, a.grow * 1.5);
  return (a.health / (theirs + 1e-9)) / (0.4 * h.health / (ours + 1e-9));
}
// (a herd mate standing with a mother of its herd: beside her, facing the hunter)
function standWith(sim, a, m, h) {
  const tick = sim.tick, ux = h.x - m.x, uy = h.y - m.y, ud = Math.hypot(ux, uy) || 1, side = (a.id & 1) ? 1 : -1, r = m.reachD + a.reachD;
  const sx = m.x - uy / ud * r * side, sy = m.y + ux / ud * r * side; a.threat = h;
  if (Math.hypot(sx - a.x, sy - a.y) > 6) { a.state = HERD; a.tx = sx; a.ty = sy; a.pace = FLAT; a.why = WHY_STAND_WITH; a.thinkAt = tick + ST(1); }
  else { a.state = FIGHT; a.target = h; a.warnOf = null; a.why = WHY_STAND_WITH; a.thinkAt = tick + ST(2); }
  if (a.standOf !== h) { a.standOf = h; sim.tally[a.k].stoodWith++; tell(sim, a, EV.STOOD, h.k, 1, h.id); }
}
// (is the young one guarded against this hunter: its mother stands by it, facing the hunter, on the hunter's side of it)
function guarded(sim, a, p) {
  const m = p.guardBy; if (!m.alive || sim.tick - p.guardT > ST(8) || m.why !== WHY_STAND || Math.hypot(m.x - p.x, m.y - p.y) > m.reachD + p.reachD + 10) return false;
  return Math.hypot(m.x - a.x, m.y - a.y) < Math.hypot(p.x - a.x, p.y - a.y) + 2 && inFront(m, a);
}
// (PACKS LIKE WOLVES, with the switch on: a male born in a ground, of a kind that hunts in packs, stays in it)
// (round eight: the share of a blow on its front a kind's guard turns; the dome-head's is a number in the cost table)
// (the real-time lab: a kind with a guarded front by the armour rule (sp.front) has it always, in its body (animals.js frontK), so not again here)
export const guardOf = (T, k) => { const sp = SPECIES[k]; return (sp.dome && domeHisOn(T)) || sp.front ? 0 : sp.guardT ? T[sp.guardT] : sp.guard || 0; };
// (round eight: the dome as the game's maker measured it is working: its front is the dome's own, not the round-seven guard)
export const domeHisOn = (T) => T.domeHis > 0 && T.domeTough > 0 && T.domeWay > 0;
// (round twenty-one, "A pack takes in a lone male too": a male taken in is a pack male of that ground whatever "Pack males stay" says (off by default:
// the first try left him a pack male only with it on, and he left the pack at his next daily look and set out for new ground))
const packMale = (sim, a) => a.grp !== null && (a.eats & B_MEAT) !== 0 && ((sim.T.packStay > 0 && a.g[G.herding] > 0.4) || (sim.T.maleJoin > 0 && a.joinG === a.grp));
// (a point to walk to: somewhere within `r` of a place, on its own bank)
function roam(sim, a, cx, cy, r) {
  const w = sim.world, rng = sim.rng;
  for (let k = 0; k < 4; k++) {
    const tx = Math.max(4, Math.min(w.width - 4, cx + (rng.next() - 0.5) * 2 * r)), ty = Math.max(4, Math.min(w.height - 4, cy + (rng.next() - 0.5) * 2 * r)), c = w.cellAt(tx, ty);
    if (w.type[c] !== DEEP && (w.bank[c] === a.bank || a.bank === 2 || a.flies)) { a.tx = tx; a.ty = ty; a.pace = WALK; return; }
  }
  a.tx = a.x; a.ty = a.y; a.pace = WALK;
}

// (it sets off for new ground: for a day or so, herd mates with less standing may follow it; the log counts the times a herd was there to follow)
function setOff(sim, a, herdN, myS) { a.leadT = sim.tick; a.leadS = myS; if (herdN >= 4) sim.tally[a.k].setOffs++; }


// ---------------------------------------------------------------- round seven: smarter hunters ----
// HUNTERS REMEMBER. A hunter keeps a rough map of the land in squares of MEM_CELL: when it last searched each one, and a short
// list of places it saw plant eaters, with the day of the year. With nothing in sight it sets out for the likeliest ground,
// where it saw prey at this time of year, or ground it has not searched lately, near water in the dry season, and keeps going
// until it gets there. A place it searched and found empty it forgets.
export const MEM_CELL = 200, MEM_SPOTS = 10, MEM_KEEP = 30;   // (a square's size; places remembered; days a place is kept)
function memOf(sim, a) {
  if (a.hm === null) { const w = sim.world, nx = Math.ceil(w.width / MEM_CELL), ny = Math.ceil(w.height / MEM_CELL); a.hm = { nx, ny, vis: new Float64Array(nx * ny), spots: [], goal: null }; }
  return a.hm;
}
const memCell = (hm, x, y) => Math.min(hm.ny - 1, (y / MEM_CELL) | 0) * hm.nx + Math.min(hm.nx - 1, (x / MEM_CELL) | 0);
// (each time it looks about: the square it is in is searched; the nearest plant eater it noticed is a place to remember; a
// remembered place it stands in and finds empty is forgotten)
function huntSaw(sim, a, b) {
  const hm = memOf(sim, a), tick = sim.tick, doy = dayOfYear(tick);
  hm.vis[memCell(hm, a.x, a.y)] = tick + 1;
  if (b !== null && sim.T.huntMemory > 0 && sim.smart) {
    let sp = null; for (const q of hm.spots) if (Math.abs(q.x - b.x) + Math.abs(q.y - b.y) < 150) { sp = q; break; }
    if (sp !== null) { sp.x = b.x; sp.y = b.y; sp.t = tick; sp.doy = doy; sp.n++; }
    else { if (hm.spots.length >= MEM_SPOTS) { let o = 0; for (let i = 1; i < hm.spots.length; i++) if (hm.spots[i].t < hm.spots[o].t) o = i; hm.spots.splice(o, 1); } hm.spots.push({ x: b.x, y: b.y, t: tick, doy, n: 1, water: sim.world.water().d[sim.world.cellAt(b.x, b.y)] < 3 }); }
  } else for (let i = hm.spots.length - 1; i >= 0; i--) { const q = hm.spots[i]; if (tick - q.t > TPD / 4 && Math.abs(q.x - a.x) + Math.abs(q.y - a.y) < 80) hm.spots.splice(i, 1); }
}
// (with nothing in sight: keep on toward the ground it chose, or choose)
function rangeOut(sim, a, hunger) {
  const hm = memOf(sim, a), tick = sim.tick, w = sim.world, T = sim.T;
  a.pace = hunger > 0.5 && a.g[G.herding] < 0.5 ? TROT : WALK; a.thinkAt = tick + ST(8);
  const gl = hm.goal;
  if (gl !== null && tick < gl.until && Math.hypot(gl.x - a.x, gl.y - a.y) > 40) { a.tx = gl.x; a.ty = gl.y; a.why = gl.why; return; }
  hm.goal = null;
  // (it looks as far as about five days' walk: the handful's starving tyrant had its prey 600 to 800 away. The real-time lab: a
  // day's walk is a real one, its walking speed for most of a day of the day clock)
  const day = a.walk * DAY_SECS * 0.7, far = day * 5 * sim.reachK, doy = dayOfYear(tick), dry = w.wetNow < 0.5;
  // (a hunter with ground of its own keeps to it unless hunger drives it out)
  const gd = a.ground !== null ? a.ground : a.grp, keep = gd !== null && hunger < 0.5 ? gd : null;
  let best = -1e9, bx = a.x, by = a.y, bw = WHY_RANGE;
  for (let i = hm.spots.length - 1; i >= 0; i--) {
    const q = hm.spots[i], age = (tick - q.t) / TPD;
    if (age > MEM_KEEP || hm.vis[memCell(hm, q.x, q.y)] > q.t + TPD / 2 + 1) { if (age > 1) { hm.spots.splice(i, 1); continue; } }
    const dd = Math.hypot(q.x - a.x, q.y - a.y); if (dd > far || (keep !== null && Math.hypot(q.x - keep.x, q.y - keep.y) > keep.r * 1.2)) continue;
    let dDoy = Math.abs(doy - q.doy); if (dDoy > DPY / 2) dDoy = DPY - dDoy;
    const v = 1.2 * Math.exp(-age / 3) + (age > 8 && dDoy < 3 ? 0.6 * (1 - dDoy / 3) : 0) + 0.1 * Math.min(3, q.n) / 3 - dd / day * 0.15;
    if (v > best) { best = v; bx = q.x; by = q.y; bw = q.water ? WHY_MEM_WATER : WHY_MEM_PREY; }
  }
  const mx = (a.x / MEM_CELL) | 0, my = (a.y / MEM_CELL) | 0;
  for (let cy = 0; cy < hm.ny; cy++) for (let cx = 0; cx < hm.nx; cx++) {
    if (cx === mx && cy === my) continue;
    const px = Math.min(w.width - 10, (cx + 0.5) * MEM_CELL), py = Math.min(w.height - 10, (cy + 0.5) * MEM_CELL), dd = Math.hypot(px - a.x, py - a.y);
    if (dd > far || (keep !== null && Math.hypot(px - keep.x, py - keep.y) > keep.r * 1.2)) continue;
    const c = w.cellAt(px, py); if (w.type[c] === DEEP || (w.bank[c] !== a.bank && a.bank !== 2 && !a.flies)) continue;
    const since = hm.vis[cy * hm.nx + cx] > 0 ? (tick - hm.vis[cy * hm.nx + cx] + 1) / TPD : 20;
    let v = 0.4 * Math.min(1, since / 8) + (dry && w.water().d[c] < 4 ? 0.25 : 0) + 0.1 * w.fert[c] - dd / day * 0.15, why = WHY_RANGE;
    // (HEAD FOR WATER HOLES AND HERD GROUNDS, round seven: a water hole it has not been to for five days, or ground where it smells the herds)
    if (T.huntWater > 0) { if (w.water().d[c] < 2.5 && since > 5) { v += 0.5 * T.huntWater; why = WHY_TO_WATERHOLE; } const sc = w.scentPrey, hs = sc[c] + (c > 0 ? sc[c - 1] : 0) + sc[c + 1 < w.N ? c + 1 : c] + (c >= w.W ? sc[c - w.W] : 0) + (c + w.W < w.N ? sc[c + w.W] : 0); if (hs > T.scentFaint) { const hv = Math.min(0.6, hs * 0.3) * T.huntWater; v += hv; if (hv > 0.2 && why === WHY_RANGE) why = WHY_TO_HERDGROUND; } }
    if (v > best) { best = v; bx = px; by = py; bw = why; }
  }
  const dd = Math.hypot(bx - a.x, by - a.y);
  hm.goal = { x: bx, y: by, why: bw, until: tick + secs(dd / (a.walk * a.slow + 0.01) * 1.6) + ST(20) };
  a.tx = bx; a.ty = by; a.why = bw; sim.tally[a.k].memGoals++; if (bw === WHY_MEM_PREY || bw === WHY_MEM_WATER) sim.tally[a.k].memSpots++; else if (bw === WHY_TO_WATERHOLE) sim.tally[a.k].waterGoals++; else if (bw === WHY_TO_HERDGROUND) sim.tally[a.k].herdGoals++;
}
// WAITING IN AMBUSH. A hungry hunter with nothing worth chasing in sight looks over the ground within its reach for the strongest
// fresh scent of plant eaters (where they come to drink, the water's edge first, or a path a herd has just used), goes there and
// lies still for up to half a day; after an ambush that came to
// nothing it ranges for a day before it waits again.
function setAmbush(sim, a, hunger) {
  const tick = sim.tick; if (hunger < 0.3 || hunger > 0.85 || tick - a.ambFail < TPD) return false;
  const w = sim.world, wd = w.water(), sc = w.scentPrey, cx = a.cell % w.W, cy = (a.cell / w.W) | 0, r = Math.max(4, Math.min(16, Math.round(a.walk * DAY_SECS * 0.35 * sim.reachK / CELL)));
  let best = sim.T.scentFaint * 2, bc = -1;
  for (let dy = -r; dy <= r; dy += 2) for (let dx = -r; dx <= r; dx += 2) {
    const nx = cx + dx, ny = cy + dy; if (nx < 1 || ny < 1 || nx >= w.W - 1 || ny >= w.H - 1 || dx * dx + dy * dy > r * r) continue;
    const c = ny * w.W + nx; if (w.isWater(c) || (w.bank[c] !== a.bank && a.bank !== 2)) continue;
    // (where they come to drink, or a path a herd has just used; the water's edge is the better place, and cover hides it)
    const v = (sc[c] + sc[c - 1] + sc[c + 1] + sc[c - w.W] + sc[c + w.W]) * (wd.d[c] <= 2 ? 1.5 : 1) * (1 + 0.5 * w.forest[c]) * (1 - 0.3 * Math.hypot(dx, dy) / r);
    if (v > best) { best = v; bc = c; }
  }
  if (bc < 0) return false;
  a.ambX = (bc % w.W + 0.5) * CELL; a.ambY = (((bc / w.W) | 0) + 0.5) * CELL;
  a.ambUntil = tick + secs(Math.hypot(a.ambX - a.x, a.ambY - a.y) / (a.walk * a.slow + 0.01) * 1.5) + TPD / 2; sim.tally[a.k].ambushes++;
  return true;
}
function ambushOn(sim, a) {
  const tick = sim.tick, d = Math.hypot(a.ambX - a.x, a.ambY - a.y);
  if (d > 12) { a.state = SEEK; a.tx = a.ambX; a.ty = a.ambY; a.pace = WALK; a.why = WHY_AMBUSH_GO; a.thinkAt = tick + ST(6); }
  else { a.state = IDLE; a.why = WHY_AMBUSH; a.thinkAt = tick + ST(4); }
  if (tick + ST(8) >= a.ambUntil) a.ambFail = tick;
}
// HERDS BUNCH UP OR SPREAD OUT: how far apart it keeps from its herd, as a share of round six's, by its alarm (0 calm .. 1):
// calm, up to 1 + k; at a third alarmed, as before; fully alarmed, down to a third (k = 1)
export function cycleOf(alarm, k) { const al = alarm > 1 ? 1 : alarm; return al < 1 / 3 ? 1 + k * (1 - 3 * al) : 1 - k * 0.67 * (al - 1 / 3) / (2 / 3); }

// ---- hungry: a carcass, a hunt, a nest to raid, fish, or the best feeding it can find ----
// (round eleven: the river or lake cell (water it could drink, never the sea) within `rc` cells of cell `c` with the most fish,
// the nearer the better; -1 if none)
const FISH_LOW = 6, FISH_FAR = 15;
// (round thirteen, the game's maker's "the Pteranodons skim it": `skim`, the sea's 20 m squares near the shore (sea.js), counts as water a
// flyer fishes over)
const WHY_WADE = 95, WHY_SEA_BIT = 96;   // (sea.js's numbers for these WHY lines)
function bestFish(w, c, rc, shun = -1, skim = null) {
  const W = w.W, cx = c % W, cy = (c / W) | 0, r = Math.ceil(rc), cap = w.cap[FISH], amt = w.amt[FISH], wet = w.water().d; let best = -1, bv = 0;
  for (let dy = -r; dy <= r; dy++) { const y = cy + dy; if (y < 0 || y >= w.H) continue;
    for (let dx = -r; dx <= r; dx++) { const x = cx + dx; if (x < 0 || x >= W) continue; const k = y * W + x; if (!(cap[k] > 0) || (wet[k] > 0.5 && !(skim !== null && skim[k] === 1))) continue;
      const d = Math.hypot(dx, dy); if (d > rc) continue; if (shun >= 0 && Math.abs(x - shun % W) <= 3 && Math.abs(y - ((shun / W) | 0)) <= 3) continue;
      const v = amt[k] / (1 + 0.3 * d); if (v > bv) { bv = v; best = k; } } }
  return best;
}
// (ROUND TWENTY-FIVE, "Fishers go to fish they can reach" (`fishReach`): the best fresh water within `rc` cells, by the same measure as
// bestFish, among the cells whose edge its body can walk to and fish from (world.fishEdge, its own stretch, within FISH_EDGE m of the water);
// the cell, with the spot on the shore in a.fishGx, a.fishGy; -1 if none. Round twenty-four found a fisher whose own water was fished out
// walk along the shore for the best fish in reach, which lay where its body could not stand, and go to and fro for a day and more)
const FISH_EDGE = 6, FISH_TRY = 8, FC = new Int32Array(FISH_TRY), FV = new Float64Array(FISH_TRY);
function bestFishReach(w, a, rc, shun) {
  const W = w.W, c = a.cell, cx = c % W, cy = (c / W) | 0, r = Math.ceil(rc), cap = w.cap[FISH], amt = w.amt[FISH], wet = w.water().d; let n = 0;
  for (let dy = -r; dy <= r; dy++) { const y = cy + dy; if (y < 0 || y >= w.H) continue;
    for (let dx = -r; dx <= r; dx++) { const x = cx + dx; if (x < 0 || x >= W) continue; const k = y * W + x; if (!(cap[k] > 0) || wet[k] > 0.5 || !(amt[k] > FISH_LOW)) continue;
      const d = Math.hypot(dx, dy); if (d > rc) continue; if (shun >= 0 && Math.abs(x - shun % W) <= 3 && Math.abs(y - ((shun / W) | 0)) <= 3) continue;
      const v = amt[k] / (1 + 0.3 * d); if (n === FISH_TRY && FV[n - 1] >= v) continue; let i = n < FISH_TRY ? n++ : FISH_TRY - 1;
      while (i > 0 && FV[i - 1] < v) { FV[i] = FV[i - 1]; FC[i] = FC[i - 1]; i--; } FV[i] = v; FC[i] = k; } }
  for (let i = 0; i < n; i++) { const p = w.fishEdge(FC[i], a.x, a.y, a.m, FISH_EDGE); if (p !== null) { a.fishGx = p[0]; a.fishGy = p[1]; return FC[i]; } }
  return -1;
}
// (round thirteen, the game's maker's "Spinosaurus wades into the shallow sea to fish": it weighs the best spot in reach where it can wade
// out to fish (sea.js bestSpot: no deeper than its belly) against the best fresh water in reach, by the same measure (the most fish, the
// nearer the better), and goes to the better. True if it chose the sea)
function seaFish(sim, a, atEdge, here) {
  const w = sim.world, S = sim.sea, amt = w.amt[FISH], tick = sim.tick; a.wade = S.wadeOf(a);
  if (a.seaSpot >= 0 && S.spots !== null && (a.state === FISHING || (a.state === TO_FOOD && a.why === WHY_WADE)) && amt[S.spots.c[a.seaSpot]] > FISH_LOW && S.spots.d[a.seaSpot] <= a.wade) {
    const P = S.spots, i = a.seaSpot; a.fishC = P.c[i]; a.why = WHY_WADE;
    if (a.state === TO_FOOD && Math.hypot(P.sx[i] - a.x, P.sy[i] - a.y) < 4) a.state = FISHING;
    return true; }
  const sp = S.bestSpot(a, FISH_FAR); a.seaSpot = -1; if (sp === null) return false;
  const vHere = atEdge && here >= 0 && amt[here] > FISH_LOW ? amt[here] : 0;
  const far = bestFish(w, a.cell, FISH_FAR, tick < a.fishShunT ? a.fishShun : -1), vFar = far >= 0 && amt[far] > FISH_LOW ? amt[far] / (1 + 0.3 * Math.hypot((far % w.W + 0.5) * CELL - a.x, (((far / w.W) | 0) + 0.5) * CELL - a.y) / CELL) : 0;
  if (sp.v <= Math.max(vHere, vFar)) return false;
  a.seaSpot = sp.i; a.fishC = sp.c; a.why = WHY_WADE; a.food = null;
  if (Math.hypot(sp.sx - a.x, sp.sy - a.y) < 4 || Math.hypot(sp.x - a.x, sp.y - a.y) < 12) { a.state = FISHING; return true; }
  a.state = TO_FOOD; a.tx = sp.sx; a.ty = sp.sy; a.pace = BRISK; a.route = null; return true;
}
function feed(sim, a, hunger, carc, carcD, prey, preyS, raid, hx, hy, herdN, nose, cellsToWater, wd, sameHunt, see, lead, myS, tdChosen) {
  const T = sim.T, w = sim.world, g = a.g, tick = sim.tick, rng = sim.rng, hunter = (a.eats & B_MEAT) !== 0;
  // (a carcass is the easy meal, unless it is already closing on something)
  const bar = T.huntBar * (1 - 0.5 * a.hungerK);
  // (A CARCASS OR A HUNT: with hunger driving the hunt or the hunter learning, a hunter with prey worth hunting in reach
  // leaves a carcass for it when its lean toward hunting (how hard hunger drives it, and how badly its carcass trips have
  // paid) is more than the share of its hunger the carcass would fill; with both numbers at 0 the carcass always wins)
  let over = carc !== null && prey !== null && preyS > bar && hunter && a.hungerK + T.learnHunt * (1 - a.carcPay) + (carcTurned ? T.raptorHunt * huntK19 : 0) > carcFill;   // (round nineteen: and a body it has turned from, the hungrier the more)
  // (SURE MEAT FIRST, round seven: a carcass with no danger by it is taken when it is as much as the hunt is likely to bring:
  // the chance to catch and bring the prey down, times the meal)
  let sure = false;
  // (round five, "A sure kill is sure meat": an animal it is all but sure to catch and bring down unhurt (a very old one in its failing
  // days, mostly) is as risk-free as a carcass; the hunter takes whichever is the better meal for the walk, as it weighs one carcass
  // against another: what it would eat, against how far off it is. At 0, as round four: a carcass in reach wins unless hunger drives it)
  if (!over && carc !== null && prey !== null && preyS > bar && hunter && T.sureKill > 0 && preySure >= T.sureKill && !(T.dangerAhead > 0 && nDz > 0 && dangerAt(prey.x, prey.y) > 0)) {
    const pd = Math.hypot(prey.x - a.x, prey.y - a.y); if (preyEV / (pd + 40) > carcFill / (carcD + 40)) { over = true; a.sureK = tick; } }
  if (over && T.riskFree > 0 && !sameHunt && a.sureK !== tick && !carcTurned) { const z = nDz > 0 ? dangerAtBody(carc.x, carc.y) : 0; if (carcFill * (1 - z) >= T.riskFree * preyEV) { over = false; sure = true; if (prevWhy !== WHY_SURE_MEAT) sim.tally[a.k].sureMeat++; } }
  // (round ten, FREE MEAT FIRST: a body worth the walk with no danger by it beats any hunt, unless it is in the last rush of a chase)
  if (T.bodyFirst > 0 && hunter && carc !== null && !(sameHunt && a.state === CHASE) && !(nDz > 0 && dangerAtBody(carc.x, carc.y) > 0) && !carcTurned) {   // (round nineteen: a body it has turned from is not free meat)
    if (over || (sameHunt && a.overCarc)) { sure = true; if (prevWhy !== WHY_SURE_MEAT) sim.tally[a.k].bodyFirst++; } over = false; a.overCarc = false; }
  if (carcAvoid && carc === null && prevWhy !== WHY_AVOID_CARC) sim.tally[a.k].avoidCarc++;
  if (carcAvoid) a.avoidC = carcRaw;   // (the carcass it passed over, for its card)
  if (carc !== null && !over && !(sameHunt && (a.state === CHASE || a.overCarc) && preyS > bar)) {   // (a hunt it chose over a carcass it sees through)
    if (carcAvoid && prevWhy !== WHY_AVOID_CARC) sim.tally[a.k].avoidCarc++;
    a.food = carc; a.state = carcD < a.reachD + 4 ? FEED : TO_FOOD; a.tx = carc.x; a.ty = carc.y; a.why = sure ? WHY_SURE_MEAT : carcAvoid ? WHY_AVOID_CARC : 12; a.pace = TROT;
    if (hunter) { if (a.trip === null) { a.tripNeed = a.eMax - a.energy; a.tripFood = 0; a.tripD = 0; } a.trip = carc; a.tripT = tick; }   // (one trip, if it turns from one carcass to a better one on the way)
    return; }
  if (prey !== null && preyS > bar) {
    a.target = prey; a.thinkAt = tick + ST(3); a.overCarc = over;
    if (tdChosen && sameHunt) { a.why = WHY_TAKEDOWN; if ((prey.eats & B_MEAT) === 0 && T.preyChoice > 0) prey.tdUntil = tick + ST(120); }   // (round four: a giant's takedown stays marked while the pack is at it)
    const whyOver = a.hungerK >= T.learnHunt * (1 - a.carcPay) ? 44 : 45;
    if (sameHunt) { if (over) a.why = whyOver; return; }   // (still after the same one: carry on as it was, stalking or chasing)
    a.state = STALK; a.why = over ? whyOver : preyEdge ? WHY_EDGE : 10; a.flank = 0; if (preyEdge) sim.tally[a.k].edgeTries++; a.until = tick + ST(70 * (1 + 0.5 * a.hungerK)); sim.lines[a.lin].hunts++; sim.tally[a.k].hunts++;
    wake(sim, prey);   // (a hunter starting on it: it takes its next step at the next half-second)
    // (a pack's chosen takedown of a big hunter: marked on the big hunter while it lasts, so the pack mates called in know it)
    if (tdChosen) { a.why = WHY_TAKEDOWN; prey.tdUntil = tick + ST(120); tell(sim, a, EV.TAKEDOWN, prey.k, prey.grow < 1 ? 1 : 0, prey.id); sim.tally[a.k].takedowns++; if ((prey.eats & B_MEAT) === 0) sim.tally[a.k].bigHunts++; sim.note('A pack of ' + sim.lines[a.lin].name + 's set out to take down ' + (prey.grow < 1 ? 'a young ' : 'a ') + sim.lines[prey.lin].name); }
    { const Y = sim.tally[a.k]; if (over) Y.huntsOver++; if (a.energy < 0.5 * a.eMax && a.grow >= 1) Y.huntsHungry++; if (sim.light < 0.3) Y.huntsNight++;
      // (round seven: a hunt sprung from an ambush)
      a.huntAmb = prevWhy === WHY_AMBUSH; if (a.huntAmb) { Y.ambushHunts++; tell(sim, a, EV.AMBUSHED, prey.k, prey.grow < 1 ? 1 : 0, prey.id); a.ambUntil = 0; } }
    if (T.youngHunt < 1) callYoung(sim, a, prey);
    // (a pack: hungry pack mates in earshot join the hunt; cleverer packs call from farther)
    if (sim.S.balance.herds && g[G.herding] > 0.4 && a.herdN > 0) callPack(sim, a, prey);
    else if (a.partner !== null) callPartner(sim, a, prey);
    return;
  }
  if (gaPick !== null && hunter && gather(sim, a, gaPick)) return;   // (round twenty-six: "The pack gathers before it starts")
  if (raid !== null) { a.food = raid; a.state = TO_FOOD; a.tx = raid.x; a.ty = raid.y; a.why = 25; a.pace = TROT; return; }
  if ((a.eats & B_FISH) !== 0 && a.eff[4] > 0.3) {
    // (round eleven, the game's maker's "the fisher fishes at the water's edge": on the island one on foot fishes where it would
    // drink, at the edge (round ten: anywhere within 30 m of the water), and walks the way to the water first; a flyer fishes over
    // the water itself)
    // (and it fishes the best water in reach, not only the nearest: round ten's fisher stood at one fished-out pool for good, and
    // with fish first it went hungry so; a pool fished down to FISH_LOW kg it leaves for the best water within FISH_FAR cells)
    // (round thirteen, with "The fisher and the flyers fish the sea" on: a flyer skims the sea near the shore as it does the lakes; the fisher
    // wades into the shallow sea when the best fish in reach are there (seaFish))
    const seaOn = T.seaFish > 0 && sim.sea !== null && w.island, skim = seaOn && a.flies ? sim.sea.skim : null;
    const atEdge = a.flies ? cellsToWater < 0.5 || (skim !== null && skim[a.cell] === 1) : cellsToWater <= (w.island ? 0.4 : 1.5), here = bestFish(w, a.cell, 1.5, -1, skim);
    if (seaOn && !a.flies && seaFish(sim, a, atEdge, here)) return;
    // (round twenty-five, "Fishers go to fish they can reach": on foot on the island it chooses only water whose edge it can walk to (the spot
    // on the shore it will fish from), and once set out for it it keeps on its way while those fish are still worth it, instead of being
    // sent back to the nearest water the moment it steps from the edge)
    const reach = T.fishReach > 0 && w.island && !a.flies;
    if (atEdge && here >= 0 && w.amt[FISH][here] > FISH_LOW) { a.state = FISHING; a.fishC = here; a.why = 1; a.fishGo = -1; return; }
    if (reach && a.fishGo >= 0 && a.state === TO_FOOD && a.food === null && a.why === 1 && w.amt[FISH][a.fishGo] > FISH_LOW && Math.hypot(a.fishGx - a.x, a.fishGy - a.y) > 3) { a.tx = a.fishGx; a.ty = a.fishGy; a.pace = BRISK; return; }
    a.fishGo = -1;
    // (with it on, one away from the water goes straight to the best fish it can reach, when there are any: the nearest water may be a trickle
    // with no fish in it (watched on main: fishers went to and fro between such a trickle and the fish beyond it, and fished a fiftieth of the day))
    const farR = reach && !atEdge ? bestFishReach(w, a, FISH_FAR, tick < a.fishShunT ? a.fishShun : -1) : -1;
    if (farR >= 0) { a.state = TO_FOOD; a.food = null; a.tx = a.fishGx; a.ty = a.fishGy; a.why = 1; a.pace = BRISK; a.route = null; a.fishGo = farR; return; }
    // (one on foot away from the water first takes its known way to the nearest water; a pool it found no way to it shuns a while)
    if (!atEdge && w.island && !a.flies) { const r = w.waterRoute(a.x, a.y, a.m, sim.T.routeCorner > 0); if (r !== null) { const p = r[r.length - 1]; a.state = TO_FOOD; a.food = null; a.tx = p[0]; a.ty = p[1]; a.why = 1; a.pace = BRISK; a.route = r; a.routeX = p[0]; a.routeY = p[1]; a.routeK = 0; return; } }
    const far = reach ? bestFishReach(w, a, FISH_FAR, tick < a.fishShunT ? a.fishShun : -1) : bestFish(w, a.cell, FISH_FAR, tick < a.fishShunT ? a.fishShun : -1, skim);
    if (far >= 0 && far !== here && w.amt[FISH][far] > FISH_LOW) { a.state = TO_FOOD; a.food = null; a.tx = reach ? a.fishGx : (far % w.W + 0.5) * CELL; a.ty = reach ? a.fishGy : (((far / w.W) | 0) + 0.5) * CELL; a.why = 1; a.pace = BRISK; a.route = null; if (reach) a.fishGo = far; return; }
    if (atEdge) { a.state = FISHING; a.fishC = here; a.why = 1; return; }
    if (w.island && !a.flies) { const r = w.waterRoute(a.x, a.y, a.m, sim.T.routeCorner > 0); if (r !== null) { const p = r[r.length - 1]; a.state = TO_FOOD; a.food = null; a.tx = p[0]; a.ty = p[1]; a.why = 1; a.pace = BRISK; a.route = r; a.routeX = p[0]; a.routeY = p[1]; a.routeK = 0; return; } }
    const near = wd.near[a.cell]; if (near >= 0) { a.state = TO_FOOD; a.tx = (near % w.W + 0.5) * CELL; a.ty = (((near / w.W) | 0) + 0.5) * CELL; a.why = 1; a.pace = BRISK; return; }
  }
  if ((a.eats & B_GRID) !== 0) {
    // it feeds from the patch it stands in (its own cell and the eight around it), taking the best of them; when
    // the whole patch is thin it looks farther, as far as its nose reaches, a herd animal leaning toward the herd
    const c = a.cell, cx = c % w.W, cy = (c / w.W) | 0;
    let best = foodAt(sim, a, c) * 1.05, bc = c;
    for (let k = 0; k < 8; k++) {
      const nx = cx + DX[k], ny = cy + DY[k]; if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue;
      const nc = ny * w.W + nx; if (w.type[nc] === DEEP || w.type[nc] === FORD || (w.bank[nc] !== a.bank && a.bank !== 2)) continue;
      const v = foodAt(sim, a, nc); if (v > best) { best = v; bc = nc; }
    }
    if (best > a.memFv || tick - a.memFt > TPD * (2 + 20 * g[G.memory])) { a.memFx = a.x; a.memFy = a.y; a.memFv = best; a.memFt = tick; }
    // (it stays while the patch still gives most of the best feeding it remembers, and moves on before the patch is
    // bare: real grazers leave a patch when it yields less than they have come to expect)
    // (ROAMING, a gene of its own: how readily it leaves thinning ground and how far it goes for better. A middling
    // roamer leaves a patch that gives under three fifths of the best feeding it remembers; the keenest at four
    // fifths; a stayer hangs on until two fifths. The cost is what walking burns, feeding time lost, and distance from
    // water and from the herd's eyes)
    const roamK = 0.5 + g[G.roaming];
    // (LED BY A ROAMER: a herd mate with more standing has set off for new ground. An animal whose own patch has
    // thinned below what it remembers goes with it, by its Herding; the ones still feeding well stay, so a herd on
    // ground that cannot feed all of it splits, part following the roamer away)
    if (lead !== null && a.askT !== lead.leadT && best < a.memFv && sim.S.balance.herds) {
      a.askT = lead.leadT;
      if (rng.next() < g[G.herding]) { a.state = TO_FOOD; a.tx = Math.max(4, Math.min(w.width - 4, lead.tx + (rng.next() - 0.5) * 50)); a.ty = Math.max(4, Math.min(w.height - 4, lead.ty + (rng.next() - 0.5) * 50)); a.why = 31; a.pace = TROT; a.leadT = lead.leadT; a.leadS = myS; sim.tally[a.k].follows++; return; }
    }
    // (WANDER AWAY FROM THE HUNTERS, round seven: a hunter seen near here lately makes it keener to leave)
    // (round twelve, "Small kinds avoid raptors": the small kinds the same way from where they saw raptors in the last two days)
    // (round eighteen, "Small kinds get farther away": that memory kept (1 + the number) times as long, and half as wide again; a place where
    // its family was killed kept out of for good, as far as BAD_R)
    const smallK = SPECIES[a.k].small === true, aw = smallK ? T.smallAway : 0, wR = 500 + 250 * aw;
    const wA = T.wanderAway > 0 ? T.wanderAway : smallK && T.shunRaptors > 0 && tick - a.rT < 2 * TPD * (1 + aw) ? T.shunRaptors : 0, wX = T.wanderAway > 0 ? a.hX : a.rX, wY = T.wanderAway > 0 ? a.hY : a.rY;
    const badK = a.bad !== null ? 1 - badAt(a, a.x, a.y, T.smallLeave) : 0;
    const awayK = (wA > 0 && (T.wanderAway > 0 ? tick - a.hT < 3 * TPD : true) ? wA * Math.max(0, 1 - Math.hypot(wX - a.x, wY - a.y) / wR) : 0) + badK;
    if (best >= Math.max(0.1, (0.4 + 0.4 * g[G.roaming] + 0.3 * awayK) * a.memFv)) { a.state = GRAZE; a.fc = bc; a.why = 1; return; }
    // (a herd animal leans toward the herd when it picks where to feed next; a roamer less so, a stayer more)
    const lean = sim.S.balance.herds && herdN > 0 ? g[G.herding] * 0.0012 * (1.5 - g[G.roaming]) / (T.herdCycle > 0 ? cycleOf(a.alarm, T.herdCycle) : 1) : 0, d0 = lean > 0 ? Math.hypot(hx - a.x, hy - a.y) : 0, far0 = Math.max(3, Math.min(15, Math.round(Math.max(see, nose) / CELL * 0.6 * roamK)));
    let fbest = best * 1.25, fc = -1, fring = 0, fpx = 0, fpy = 0; const isl = w.island && !a.flies;
    // (round seven, Young stay with the herd: a young one with its herd about does not set off alone for far feeding)
    const youngNoFar = T.youngStay > 0 && a.grow < 0.5 && herdN > 0;
    const drift = T.groundsWay > 0 && tick - a.bgT < TPD / 2, ming = T.mingle > 0 && a.adult < 1000 && tick - a.gT < TPD / 2, seven = drift || ming || awayK > 0;
    const blockedGoal = isl && tick - a.noWayT < TPD / 4;
    for (let ring = 0; ring < 2; ring++) {
      const far = ring === 0 ? 3 : far0; if (ring === 1 && (far0 <= 3 || youngNoFar)) break;
      for (let k = 0; k < 16; k++) {
        const nx = cx + Math.round(DX16[k] * far), ny = cy + Math.round(DY16[k] * far); if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue;
        const nc = ny * w.W + nx; if (w.type[nc] === DEEP || w.type[nc] === FORD || (w.bank[nc] !== a.bank && a.bank !== 2)) continue;
        let v = foodAt(sim, a, nc) * (0.85 + 0.3 * rng.next()) * (ring === 0 ? 1 : 0.9); if (lean > 0) v += (d0 - Math.hypot(hx - (nx + 0.5) * CELL, hy - (ny + 0.5) * CELL)) * lean;
        // (round seven: it leans toward its breeding ground while it drifts there, toward the armed herd it keeps near, and away from where it saw a hunter)
        if (seven) { const px = (nx + 0.5) * CELL, py = (ny + 0.5) * CELL;
          if (drift) v += (Math.hypot(a.bgX - a.x, a.bgY - a.y) - Math.hypot(a.bgX - px, a.bgY - py)) * 0.0015;
          if (ming) v += (Math.hypot(a.gX - a.x, a.gY - a.y) - Math.hypot(a.gX - px, a.gY - py)) * 0.002 * T.mingle;
          if (awayK > 0) { if (wA > 0) v -= wA * best * 0.8 * Math.max(0, 1 - Math.hypot(wX - px, wY - py) / wR); if (badK > 0) v -= best * 0.8 * (1 - badAt(a, px, py, T.smallLeave)); } }
        // (round three: on the island only a patch it can walk to, on its own stretch of ground: see world.js reachIn)
        // (round four, found by watching: nor a patch it has just found no way to: a nine-tonne three-horn among trunks asked for the
        // same patch again and again for most of a day, in round three as well)
        if (v > fbest && blockedGoal) { const px = (nx + 0.5) * CELL, py = (ny + 0.5) * CELL; if (Math.abs(px - a.noWayX) < CELL * 1.5 && Math.abs(py - a.noWayY) < CELL * 1.5) continue; }
        if (v > fbest) { if (isl) { const p = w.reachIn(nc, a.x, a.y, a.m); if (p === null) continue; fpx = p[0]; fpy = p[1]; } fbest = v; fc = nc; fring = ring; }
      }
    }
    // (round three: on its way to a patch, it keeps to it while that patch still holds most of what the best one now on offer does,
    // rather than turning to another nearly as good each time it takes stock: among trees the ways to two such patches part round
    // the trunks, and round three's first herds swung back and forth between them for half a day)
    if (fc >= 0 && a.state === TO_FOOD && a.food === null && (prevWhy === 17 || prevWhy === WHY_WANDER_AWAY || prevWhy === WHY_DRIFT) && Math.hypot(a.tx - a.x, a.ty - a.y) > 3) {
      const cur = foodAt(sim, a, w.cellAt(a.tx, a.ty)); if (cur >= 0.8 * fbest && !(blockedGoal && Math.abs(a.tx - a.noWayX) + Math.abs(a.ty - a.noWayY) < 10)) { a.why = prevWhy; return; } }
    if (fc >= 0 && fring === 1) setOff(sim, a, herdN, myS);   // (a far patch: it is setting off, and herd mates may follow)
    if (fc >= 0) { a.state = TO_FOOD; a.tx = (fc % w.W + 0.25 + 0.5 * rng.next()) * CELL; a.ty = (((fc / w.W) | 0) + 0.25 + 0.5 * rng.next()) * CELL; a.why = 17; a.pace = TROT;
      if (isl && (!w.canWalk(a.tx, a.ty, a) || w.stretchAt(a.tx, a.ty, a.m) !== w.stretchAt(a.x, a.y, a.m))) { a.tx = fpx; a.ty = fpy; }
      if (awayK > 0 && fring === 1) { a.why = WHY_WANDER_AWAY; sim.tally[a.k].wanderedAway++; } else if (drift && fring === 1) a.why = WHY_DRIFT; return; }
    if (best > 0.03) { a.state = GRAZE; a.fc = bc; a.why = 1; return; }
    // nothing near: the best place it remembers, or strike out
    if (youngNoFar) { a.state = HERD; a.tx = hx; a.ty = hy; a.pace = WALK; a.why = WHY_TO_HERD; a.thinkAt = tick + ST(6); return; }
    if (a.memFx >= 0 && a.memFv > 0.2 && Math.abs(a.memFx - a.x) + Math.abs(a.memFy - a.y) > 40) { a.state = TO_FOOD; a.tx = a.memFx; a.ty = a.memFy; a.why = 24; a.pace = BRISK; a.memFv *= 0.7; setOff(sim, a, herdN, myS); return; }
  }
  // (round twenty-one, "Starving raptors go to the last herd with young")
  if (hunter && T.herdGo > 0 && a.k === RAPTOR_K && a.grow >= 0.5 && herdGo(sim, a, hunger, nose)) return;
  // (a hunter with nothing in sight prowls, half the time toward the nearest water, where the hunted must come to drink)
  a.state = SEEK; a.why = hunter ? (T.nightHunt > 0 && sim.smart && sim.light < 0.3 && a.seeN > 0.6 * a.seeD ? WHY_NIGHT_PROWL : 28) : 17;
  const near = wd.near[a.cell];
  // (round seven: a hunter lying in wait stays there until its time is up)
  if (hunter && T.ambush > 0 && sim.smart && tick < a.ambUntil) { ambushOn(sim, a); return; }
  if (hunter && T.huntMemory === 0 && a.memFx >= 0 && tick - a.memFt < TPD * (2 + 20 * g[G.memory]) && Math.abs(a.memFx - a.x) + Math.abs(a.memFy - a.y) > 60) { roam(sim, a, a.memFx, a.memFy, 90); a.why = 24; a.memFt -= TPD * 2; }
  else if (hunter && tick - a.preyT < TPD / 4 && Math.abs(a.preyX - a.x) + Math.abs(a.preyY - a.y) > 30 && callSpot(sim, a)) { a.tx = CSX; a.ty = CSY; a.pace = hunger > 0.4 ? TROT : WALK; a.why = 38; if (a.preyGo !== a.preyT) { a.preyGo = a.preyT; sim.tally[a.k].huntersToCall++; } a.thinkAt = tick + ST(6); return; }
  // (WAITING IN AMBUSH, round seven: rather than follow a trail, water where the plant eaters' fresh scent lies; then, HUNTERS
  // REMEMBER: the likeliest ground)
  else if (hunter && T.ambush > 0 && sim.smart && setAmbush(sim, a, hunger)) { ambushOn(sim, a); return; }
  else if (hunter && (sim.S.balance.scent ? trail(sim, a, nose) : scent(sim, a, nose))) { a.why = 29; if (hunger > 0.4) a.pace = TROT; a.thinkAt = tick + ST(sim.S.balance.scent ? 4 : 8); return; }
  else if (hunter && (T.huntMemory > 0 || T.huntWater > 0) && sim.smart) { rangeOut(sim, a, hunger); return; }
  else if (hunter && near >= 0 && cellsToWater > 4 && rng.next() < 0.5) roam(sim, a, (near % w.W + 0.5) * CELL, (((near / w.W) | 0) + 0.5) * CELL, 80);
  // (a lone hunter ranges far, and farther the hungrier it is; a pack keeps to its own ground and stays together)
  // (a hunter holding a ground, or living in one, hunts over that ground)
  else if (hunter && (a.ground !== null || a.grp !== null)) { const gd = a.ground !== null ? a.ground : a.grp; roam(sim, a, gd.x, gd.y, gd.r); }
  else { roam(sim, a, a.x * 0.7 + a.homeX * 0.3, a.y * 0.7 + a.homeY * 0.3, hunter ? (260 + (1 - g[G.herding]) * (300 + 400 * hunger)) * sim.reachK : 260 * (0.5 + g[G.roaming])); if (!hunter) setOff(sim, a, herdN, myS); }
  if (hunter && hunger > 0.5 && g[G.herding] < 0.5) a.pace = TROT;
  a.thinkAt = tick + ST(8);
}
// (ROUND TWENTY-ONE, STARVING RAPTORS GO TO THE LAST HERD WITH YOUNG, the game's maker's choice: "When starving it walks to the last herd it saw with
// young, so it tries more often (and gets hurt more often)". Measured on main (round twenty): a starving raptor seldom came upon a young or weak big
// plant eater at all (about one try a year on an island). Now, with nothing better to eat or hunt in reach, from half empty it walks to where it last
// saw a herd with a young, very old, hurt or sick one (within two days): the hungrier and the nearer the place, the surer it sets out (a die each
// look, so a raptor a little past half empty mostly does not go, one nearly starving nearly always does); once on its way it keeps going. Pack
// mates near it that are hungry too (past a third empty) go with it. There it finds what it finds: the edge rule decides any try; with no young or
// weak one in sight when it arrives, the place is spent)
const HERD_FAR = 1500, HERD_AT = 80;   // (m: a place this far off or more is not worth the walk)
// (ROUND TWENTY-TWO, STARVING RAPTORS FOLLOW THE HERD, the game's maker: "It still turns aside for danger or a meal, but follows the herd if the herd has
// moved on". Measured on main (round twenty-one): of 191 walks on 12 islands over 6 years, 30 reached the herd; most came to an empty place. Now one that
// comes to where it saw the herd and has no young or weak one of it in sight follows it for up to FOLLOW_T (times the number): toward the nearest of
// that kind it sees, else up the freshest scent of plant eaters its nose catches (the trail the lab's hunters already read); with neither, it gives up.
// A danger, a body or prey in reach still come first, as on the walk)
const FOLLOW_T = TPD / 4;
function follow(sim, a, hunger, nose) {
  const tick = sim.tick;
  if (a.efT === tick && Math.hypot(a.efX - a.x, a.efY - a.y) > 30) { a.tx = a.efX; a.ty = a.efY; }
  else if (!(sim.S.balance.scent ? trail(sim, a, nose, true) : scent(sim, a, nose))) { a.efUntil = -1e9; return false; }
  a.state = SEEK; a.pace = hunger > 0.6 ? TROT : WALK; a.why = WHY_HERD_FOLLOW; a.thinkAt = tick + ST(4); return true;
}
function herdGo(sim, a, hunger, nose = a.nose) {
  const T = sim.T, tick = sim.tick, w = sim.world, fOn = T.herdFollow > 0;
  // (round twenty-two: following a herd that moved on, until it sees a young or weak one of it again (then it walks to that, below) or gives up)
  if (fOn && prevWhy === WHY_HERD_FOLLOW && tick < a.efUntil && a.ehT !== tick) return follow(sim, a, hunger, nose);
  if (tick - a.ehT > 2 * TPD) return false;
  const d = Math.hypot(a.ehX - a.x, a.ehY - a.y);
  // (it is there: what it came for it weighs as the one it is after for a while (ehGo, think). Within 80 m, in sight of the herd: measured, raptors
  // walking to long-necks stopped short of 40 m, keeping the berth they give big armed animals, and walked on for two days)
  // (round twenty-two: with none of the young or weak in sight at this look, the herd has moved on: it follows it)
  if (d < HERD_AT) { const gone = a.ehT !== tick, was = prevWhy === WHY_HERD_GO || prevWhy === WHY_HERD_FOLLOW; a.ehT = -1e9; if (was) a.ehArr = tick;
    if (fOn && gone && prevWhy === WHY_HERD_GO) { a.efUntil = tick + Math.round(FOLLOW_T * Math.min(2, T.herdFollow)); if (follow(sim, a, hunger, nose)) { sim.tally[a.k].herdFollow++; return true; } }
    return false; }
  const going = prevWhy === WHY_HERD_GO || (prevWhy === WHY_HERD_FOLLOW && a.ehT === tick), told = tick - a.ehPack < TPD / 8;
  // (it weighs going once in a twelfth of a day (two and a half minutes), not at every look round, so the hungrier it is the sooner it goes)
  if (!going && !told) { if (tick - a.ehRoll < TPD / 12) return false; a.ehRoll = tick; const sk = smooth01((hunger - 0.5) / 0.3) * Math.min(1, T.herdGo) * smooth01(1 - d / HERD_FAR) * (1 - 0.5 * (tick - a.ehT) / (2 * TPD)); if (sk <= 0 || sim.rng.next() >= sk) return false; }
  let tx = a.ehX, ty = a.ehY;
  if (w.island && !a.flies && (!w.canWalk(tx, ty, a) || w.stretchAt(tx, ty, a.m) !== w.stretchAt(a.x, a.y, a.m))) { const q = w.reachIn(w.cellAt(tx, ty), a.x, a.y, a.m); if (q === null) { a.ehT = -1e9; return false; } tx = q[0]; ty = q[1]; }
  a.state = SEEK; a.tx = tx; a.ty = ty; a.pace = hunger > 0.6 ? TROT : WALK; a.why = WHY_HERD_GO; a.thinkAt = tick + ST(6);
  if (!going) { sim.tally[a.k].herdGo++;
    // (its pack mates near it that are hungry too come with it)
    if (!told && a.herdN > 0) for (const b of sim.animals) { if (b === a || !b.alive || b.lin !== a.lin || (T.ownSpecies > 0 && b.form !== a.form) || b.grow < 0.5 || b.energy > 0.67 * b.eMax || b.state === STALK || b.state === CHASE || b.state === FLEE || Math.abs(b.x - a.x) + Math.abs(b.y - a.y) > 1.4 * HERD_R) continue;
      b.ehX = a.ehX; b.ehY = a.ehY; b.ehT = a.ehT; b.ehK = a.ehK; b.ehPack = tick; } }
  return true;
}
// (a hunter with nothing in sight follows its nose: the fouled ground where herds have been feeding carries far, and
// a keener nose reads it from farther; it heads for the strongest scent within reach)
// SCENT TRAILS (with the switch on): a hungry hunter with nothing in sight reads the plant eaters' scent in the cells
// round it, as far as its nose reaches, and heads for the strongest, which is the freshest: step by step that takes it
// up a trail to whoever laid it. A poorer nose needs a stronger scent to notice it at all.
// (round twenty-two: `keen`, a raptor following a herd that moved on: it takes any cell where the scent is fresher than where it stands, by a quarter of
// the faintest it can catch, not only one clearly stronger, so it keeps to a trail laid over hours)
function trail(sim, a, nose, keen = false) {
  const w = sim.world, rng = sim.rng, cx = a.cell % w.W, cy = (a.cell / w.W) | 0, sc = w.scentPrey, T = sim.T;
  const faint = T.scentFaint / (0.15 + a.g[G.smell]), reach = Math.max(1, Math.min(8, Math.round(nose / CELL)));
  let best = keen ? Math.max(faint, sc[a.cell] + 0.25 * faint) : sc[a.cell] * 1.15 + faint, bc = -1;
  for (let ring = 1; ring <= reach; ring += ring < 2 ? 1 : 2) {
    const n = ring === 1 ? 8 : 16;
    for (let k = 0; k < n; k++) {
      const nx = cx + (ring === 1 ? DX[k] : Math.round(DX16[k] * ring)), ny = cy + (ring === 1 ? DY[k] : Math.round(DY16[k] * ring)); if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue;
      const nc = ny * w.W + nx; if (w.type[nc] === DEEP || (w.bank[nc] !== a.bank && a.bank !== 2 && w.bank[nc] !== 2 && !a.flies)) continue;
      const v = sc[nc] * (0.9 + 0.2 * rng.next()); if (v > best) { best = v; bc = nc; }
    }
  }
  if (bc < 0) return false;
  a.tx = (bc % w.W + 0.5) * CELL; a.ty = (((bc / w.W) | 0) + 0.5) * CELL; a.pace = WALK; return true;
}
// (with the Scent trails switch off: the fouled ground where herds have stayed for days is all a hunter smells)
function scent(sim, a, nose) {
  const w = sim.world, rng = sim.rng, cx = a.cell % w.W, cy = (a.cell / w.W) | 0, dung = w.dung;
  let best = dung[a.cell] * 1.3 + 0.6, bc = -1;
  for (let ring = 0; ring < 2; ring++) {
    const far = ring === 0 ? Math.max(3, Math.round(nose / CELL)) : Math.max(6, Math.round(nose / CELL * 2.2));
    for (let k = 0; k < 16; k++) {
      const nx = cx + Math.round(DX16[k] * far), ny = cy + Math.round(DY16[k] * far); if (nx < 1 || ny < 1 || nx >= w.W - 1 || ny >= w.H - 1) continue;
      const nc = ny * w.W + nx; if (w.type[nc] === DEEP || (w.bank[nc] !== a.bank && a.bank !== 2 && !a.flies)) continue;
      const v = (dung[nc] + dung[nc + 1] + dung[nc - 1] + dung[nc + w.W] + dung[nc - w.W]) * 0.4 * (0.7 + 0.6 * rng.next()); if (v > best) { best = v; bc = nc; }
    }
  }
  if (bc < 0) return false;
  a.tx = (bc % w.W + 0.5) * CELL; a.ty = (((bc / w.W) | 0) + 0.5) * CELL; a.pace = WALK; return true;
}
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
const DX16 = [], DY16 = []; for (let k = 0; k < 16; k++) { DX16.push(Math.cos(k * Math.PI / 8)); DY16.push(Math.sin(k * Math.PI / 8)); }
const gaveUp = (b, prey, tick) => (b.nwRef === prey && tick < b.nwUntil) || (tick - b.nwHuntT < TPD / 16 && Math.abs(b.x - b.nwHuntX) + Math.abs(b.y - b.nwHuntY) < 20);
// ---------------------------------------------------------------- raptor packs (round twenty-six) ----
// (round twenty-six's numbers: how near pack mates stand with it in a show (SHOW_R) and how near the hunter is (SHOW_SEE); how long a show runs
// before the hunter decides (SHOW_WAIT), how long one show lasts (SHOW_MAX), how hungry a raptor must be to stand (SHOW_HUNGER), how often it
// weighs standing again (SHOW_AGAIN), how close it goes (SHOW_GAP, metres beyond reach); how long one that ran goes back to its pack (FB_T) and
// how much it wants to (FB_U); the weight of "a pack goes together" as a dial (PT_U); how far a brother or sister may be before it follows (SIB_D);
// a gather's longest wait (GA_MAX, about two minutes), how near the mates come (GA_R), and how long prey given up on is left (GA_NO); how near the
// driven herd a cut-out one must be (CUT_NEAR) and how much more it is worth (CUT_BONUS); the parts in a pack hunt (ROLE_DRIVE, ROLE_CATCH))
const SHOW_R = 40, SHOW_SEE = 80, SHOW_WAIT = ST(4), SHOW_MAX = ST(30), SHOW_HUNGER = 0.2, SHOW_AGAIN = ST(20), SHOW_GAP = 2, SHOW_NO = TPD / 8;
const FB_T = TPD / 8, FB_U = 0.5, PT_U = 0.3, SIB_D = 40, GA_MAX = ST(75), GA_R = 40, GA_NO = TPD / 16, CUT_NEAR = 150, CUT_BONUS = 0.5;
export const ROLE_DRIVE = 1, ROLE_CATCH = 2;
const DRIVE_R = 150, DRIVE_MAX = ST(80), CATCH_HOLD = 120;
// (the body a hunter is at: the one it eats or goes to, or the one it ate at and lies by, within 40 m)
function bodyOf(sim, h) {
  const f = h.food; if (f !== null && f.meat !== undefined && f.meat >= 1 && (h.state === FEED || h.state === TO_FOOD)) return f;
  const c = h.mealC; if (c !== undefined && c !== null && c.meat >= 1 && sim.tick - h.mealT < TPD / 2 && Math.hypot(c.x - h.x, c.y - h.y) < 40) return c;
  return null;
}
// (a hunter that turned on a raptor pack's show has struck one: it has made its point and goes back to what it was doing; one blow, not a fight)
// (one that begins a show, or joins it, rouses its pack mates near it: they look at once and join it (think), before the hunter makes up its mind)
function rallyShow(sim, a) {
  const gd = a.ground !== null ? a.ground : a.grp; if (gd === null) return;
  for (const b of sim.animals) if (b !== a && b.alive && b.k === a.k && b.grow >= 0.6 && (b.ground === gd || b.grp === gd) && b.state !== FLEE && b.why !== WHY_PACK_SHOW && Math.abs(b.x - a.x) + Math.abs(b.y - a.y) < SHOW_R * 1.4) { b.thinkAt = sim.tick; wake(sim, b); }
}
// (round twenty-eight: for its card: it held its body against a pack less than an eighth of a day ago, and is still at it with raptors by)
export function heldBody(sim, a) { if (a.k === RAPTOR_K || a.sgWin || sim.tick - a.sgT > SHOW_NO || (a.state !== FEED && a.state !== TO_FOOD && a.state !== REST && a.state !== IDLE) || bodyOf(sim, a) === null) return false; for (const b of sim.animals) if (b.k === RAPTOR_K && b.alive && Math.hypot(b.x - a.x, b.y - a.y) < SHOW_SEE) return true; return false; }
function turnedOn(sim, a) { a.state = IDLE; a.target = null; a.thinkAt = sim.tick + ST(1); }
// (which bigger hunter a raptor would make a show at: a mid hunter at a body)
const showHunter = (sim, h) => h.k === MID_K && bodyOf(sim, h) !== null;
// (how many raptors it takes: all of it at three, none at two; less the bigger the hunter (a raptor's share of it about 1200 kg))
const showSize = (n, m) => smooth01(n - 2) * smooth01((n * 1200 - m) / (n * 600));
// (how full the hunter is: all of it at "Hungry enough to hunt", nothing from a tenth below it)
const showFed = (sim, h) => smooth01((h.energy / h.eMax - (sim.T.huntBelow - 0.1)) / 0.1);
// (the chance a raptor stands and makes a show with `n` of its pack about it (itself counted))
const showOdds = (sim, h, n) => showSize(n, h.m) * showFed(sim, h);
// (the chance a hunter that `n` raptors make a show at gives way: about half with three at a mid hunter that has eaten, more the more of them)
function showGive(sim, h, n) { const f = smooth01((h.energy / h.eMax - (sim.T.huntBelow - 0.1)) / 0.1); return showSize(n, h.m) * (0.35 + 0.55 * f) * (0.6 + 0.4 * smooth01((n - 3) / 3)); }
// ROUND TWENTY-EIGHT, "A pack's boldness grows with its size" (`packBold`). The game's maker: "If the raptor pack is bigger then they should be more bold
// and should be seen as more of a threat to the bigger hunter. So at 3 they should only try moving in on a fed hunter who doesn't want to deal with the
// trouble. But for a hungry hunter they probably need 6 or more to make the big hunter feel like they might be in danger."
// (how many raptors it takes to be a danger to this hunter: 3 to one that is not hungry enough to hunt, 6 to one a quarter of its reserves below that)
const PACK_FED = 3, PACK_HUNGRY = 6, PACK_SPREAD = 4;
function packNeed(sim, h) { return PACK_FED + (PACK_HUNGRY - PACK_FED) * smooth01((sim.T.huntBelow - h.energy / h.eMax) / 0.25); }
const packWeight = (n, m) => n < 3 ? 0 : smooth01((n * 1200 - m) / (n * 600));   // (less against a very big hunter, as showSize)
// (the chance `n` raptors dare to stand up to it, and the chance it takes them for a danger and gives way: even at that many, sure at two more, nothing at
// two fewer; a pack dares with one fewer than it takes to win)
export function packThreat(sim, h, n) { return packWeight(n, h.m) * smooth01((n - packNeed(sim, h) + PACK_SPREAD / 2) / PACK_SPREAD); }
export function packBoldness(sim, h, n) { return h.k !== MID_K ? 0 : packWeight(n, h.m) * smooth01((n + 1 - packNeed(sim, h) + PACK_SPREAD / 2) / PACK_SPREAD); }
// (a meeting of a hunter and a pack, until they have been apart for an eighth of a day: one draw for the pack's boldness (u) and one for the hunter's
// (v), and the most raptors it has held its body against (lost))
function meetOf(sim, h, pack) {
  const tick = sim.tick; if (h.mts === null) h.mts = []; const M = h.mts; let j = 0, m = null;
  for (let i = 0; i < M.length; i++) { const q = M[i]; if (tick - q.t > SHOW_NO) continue; if (q.p === pack) m = q; M[j++] = q; }
  M.length = j; if (m === null) M.push(m = { p: pack, t: tick, u: sim.rng.next(), v: sim.rng.next(), lost: 0 }); m.t = tick; return m;
}
// (round twenty-six, "A pack sizes up prey by the mates hunting it": its pack mates near it, by the animal each hunts (or is gathered for), and those in
// hearing that are free and hungry enough to come to a gathering call)
const PMT = new Array(12).fill(null), PMC = new Int32Array(12); let nPM = 0, nFree = 0, pmMax = 0;
function packMates(sim, a, gaOn) {
  const A = sim.animals, gr = sim.grid, T = sim.T, tick = sim.tick, R = Math.max(HERD_R, 50 + 110 * a.g[G.intelligence]);
  nPM = 0; nFree = 0; pmMax = 0;
  const mine = a.why === WHY_GATHER ? a.gaP : a.why === WHY_GATHER_JOIN ? a.gaP : null, full = T.preyChoice > 0 && sim.S.balance.fullRest ? T.huntBelow : 0.85;
  const bx0 = Math.max(0, ((a.x - R) / BUCKET) | 0), bx1 = Math.min(gr.gw - 1, ((a.x + R) / BUCKET) | 0), by0 = Math.max(0, ((a.y - R) / BUCKET) | 0), by1 = Math.min(gr.gh - 1, ((a.y + R) / BUCKET) | 0);
  for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (let j = gr.head[by * gr.gw + bx]; j >= 0; j = gr.next[j]) {
    const b = A[j]; if (b === undefined || b === a || !b.alive || b.lin !== a.lin || b.grow < 0.6 || b.g[G.herding] < 0.4 || (T.ownSpecies > 0 && b.form !== a.form)) continue;
    const d = Math.hypot(b.x - a.x, b.y - a.y); if (d > R) continue;
    let p = null;
    if ((b.state === STALK || b.state === CHASE) && b.target !== null && d < HERD_R) p = b.target;
    else if (mine !== null && d < GA_R * 1.5 && (b.why === WHY_GATHER || b.why === WHY_GATHER_JOIN) && b.gaP === mine) p = mine;
    if (p !== null) { let i = 0; while (i < nPM && PMT[i] !== p) i++; if (i === nPM) { if (nPM === PMT.length) continue; PMT[i] = p; PMC[i] = 0; nPM++; } PMC[i]++; if (PMC[i] > pmMax) pmMax = PMC[i]; }
    else if (gaOn && b.grow >= 1 && b.state !== FLEE && b.state !== DRINK && b.state !== FEED && b.state !== FIGHT && b.state !== CROSS && b.energy <= b.eMax * full && tick >= b.cool && !gaveUp(b, null, tick)) nFree++;
  }
  for (let i = nPM; i < PMT.length && PMT[i] !== null; i++) PMT[i] = null;
}
// (round twenty-six: a raptor in a pack's drive that is not yet coming on: the driver going round, or a catcher holding back while it does and until it is on the herd)
function lurking(b) { const v = b.drBy; return (b.role === ROLE_DRIVE && b.drPh === 1) || (b.role === ROLE_CATCH && v !== null && v.alive && v.role === ROLE_DRIVE && v.target !== null && (v.drPh === 1 || Math.hypot(v.target.x - v.x, v.target.y - v.y) > 40)); }
function onIt(p) { for (let i = 0; i < nPM; i++) if (PMT[i] === p) return PMC[i]; return 0; }
// (round twenty-six, "The pack gathers before it starts", the game's maker's choice: "one that sees big prey calls its mates first". It stands facing the
// prey and calls (a call the Dino Lab plays as its kind's call); its pack mates in hearing that are free and hungry enough are told, and come to stand by
// it (think, case 18). Each look it weighs the prey again counting those come; once they are enough it sets off as any hunt, calling them all in. If it
// takes longer than GA_MAX, it gives up on that one for a while. False when it gives up)
function gather(sim, a, p) {
  const tick = sim.tick, T = sim.T, Y = sim.tally[a.k];
  if (prevWhy !== WHY_GATHER || a.gaP !== p) { a.gaP = p; a.gaT = tick; Y.gathers++; a.gaCall = -1e9; }
  else if (tick - a.gaT > GA_MAX) { Y.gatherGaveUp++; a.gaNo = p; a.gaNoT = tick; a.gaP = null; return false; }
  a.state = IDLE; a.target = null; a.food = null; stop(a); turnTo(sim, a, Math.atan2(p.y - a.y, p.x - a.x)); a.why = WHY_GATHER; a.thinkAt = tick + ST(3);
  if (tick - a.gaCall >= ST(12)) { a.gaCall = tick;
    sim.calls.push({ x: a.x, y: a.y, k: a.k, lin: a.lin, why: CALL_MATE, r: 50 + 110 * a.g[G.intelligence], tick, id: a.id, gather: 1 }); sim.callN++; if (sim.calls.length > 300) sim.calls.splice(0, sim.calls.length - 200);
    const A = sim.animals, gr = sim.grid, R = 50 + 110 * a.g[G.intelligence], full = T.preyChoice > 0 && sim.S.balance.fullRest ? T.huntBelow : 0.85;
    const bx0 = Math.max(0, ((a.x - R) / BUCKET) | 0), bx1 = Math.min(gr.gw - 1, ((a.x + R) / BUCKET) | 0), by0 = Math.max(0, ((a.y - R) / BUCKET) | 0), by1 = Math.min(gr.gh - 1, ((a.y + R) / BUCKET) | 0);
    for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (let j = gr.head[by * gr.gw + bx]; j >= 0; j = gr.next[j]) {
      const b = A[j]; if (b === undefined || b === a || !b.alive || b.lin !== a.lin || b.grow < 1 || b.g[G.herding] < 0.4 || (T.ownSpecies > 0 && b.form !== a.form)) continue;
      if (Math.hypot(b.x - a.x, b.y - a.y) > R || b.state === FLEE || b.state === DRINK || b.state === FEED || b.state === FIGHT || b.state === STALK || b.state === CHASE || b.state === CROSS || b.energy > b.eMax * full || tick < b.cool) continue;
      if (b.gaBy === a && b.gaP === p && b.gaT === a.gaT) continue;
      b.gaBy = a; b.gaP = p; b.gaT = a.gaT; Y.gatherHeard++; wake(sim, b); } }
  return true;
}
function callPack(sim, a, prey) {
  const A = sim.animals, gr = sim.grid, R = 50 + 110 * a.g[G.intelligence], tick = sim.tick, T = sim.T; let side = 1, nCalled = 0;
  const bx0 = Math.max(0, ((a.x - R) / BUCKET) | 0), bx1 = Math.min(gr.gw - 1, ((a.x + R) / BUCKET) | 0), by0 = Math.max(0, ((a.y - R) / BUCKET) | 0), by1 = Math.min(gr.gh - 1, ((a.y + R) / BUCKET) | 0);
  for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (let j = gr.head[by * gr.gw + bx]; j >= 0; j = gr.next[j]) {
    const b = A[j]; if (b === a || !b.alive || b.lin !== a.lin || b.grow < 0.6 || b.g[G.herding] < 0.4 || (T.ownSpecies > 0 && b.form !== a.form)) continue;   // (round fourteen: its pack is its own species)
    if (b.state === FLEE || b.state === DRINK || b.state === STALK || b.state === CHASE || b.state === FEED || b.state === FIGHT || b.energy > b.eMax * (T.preyChoice > 0 && sim.S.balance.fullRest ? T.huntBelow : 0.85) || tick < b.cool) continue;   // (round four: a pack mate too full to hunt ("Hungry enough to hunt") is not called in, only to drop out at its next look)
    if (Math.hypot(b.x - a.x, b.y - a.y) > R) continue;
    // (round four, found by a batch: nor one that has just found no way to this quarry or given up hunting where it stands; called
    // back in at once, raptors on seed 1002 began seven hundred hunts a day for a year)
    if (gaveUp(b, prey, tick)) continue;
    if (prey.tdUntil > tick) tell(sim, b, EV.TD_JOIN, prey.k, 0, prey.id);
    b.state = STALK; b.target = prey; b.food = null; b.why = prey.tdUntil > tick ? WHY_TD_JOIN : 11; b.thinkAt = tick + ST(4); b.until = tick + ST(70); sim.tally[b.k].hunts++; if (b.grow < 1) sim.tally[b.k].youngJoined++; wake(sim, b);
    if (T.packFlank > 0 || giantHunt(sim, prey)) { b.flank = side; side = -side; }   // (round seven: to the prey's left and right, while the one that began it comes on in front)
    if (T.cutOut > 0 && nCalled < CPM.length) CPM[nCalled++] = b;
  }
  if (nCalled > 0) cutOut(sim, a, prey, nCalled);
}
// (ROUND TWENTY-SIX, "A pack cuts one out of a herd", the game's maker's choice: "Cut one out: one raptor runs at the herd from the far side, and the
// others go for the one that falls behind". When a pack of two or more sets out on a plant eater in a herd (two or more of its herd mates near it),
// the one called in with the most breath is the driver: it goes round, out of the herd's way, to the far side from its pack, then runs at the herd
// (act). The rest, the one that began it too, are catchers: they hold back where they are (or come to within 120 m) until the herd runs, then go for whichever of that herd
// is farthest apart from its herd mates, falling behind or running the wrong way (think: the prey weighing). `cutOut` below 1 is the share of such hunts)
const CPM = new Array(8).fill(null);
// (not on fliers: a flock takes to the air)
function cutOut(sim, a, prey, n) {
  const T = sim.T, tick = sim.tick;
  if (a.k !== RAPTOR_K || a.role !== 0 || (prey.eats & B_MEAT) !== 0 || prey.flies || prey.compN < 2 || (T.cutOut < 1 && sim.rng.next() >= T.cutOut)) { for (let i = 0; i < n; i++) CPM[i] = null; return; }
  let dv = CPM[0]; for (let i = 1; i < n; i++) if (CPM[i].wind > dv.wind) dv = CPM[i];
  dv.role = ROLE_DRIVE; dv.drPh = 1; dv.drT = tick; dv.drBy = dv; dv.drX = a.x; dv.drY = a.y; dv.flank = 0; dv.why = WHY_DRIVE; dv.until = Math.max(dv.until, tick + DRIVE_MAX + ST(50));
  const ct = (b) => { b.role = ROLE_CATCH; b.drBy = dv; b.drPh = 0; b.why = WHY_CATCH; b.until = Math.max(b.until, tick + DRIVE_MAX + ST(50)); };
  ct(a); for (let i = 0; i < n; i++) { if (CPM[i] !== dv) ct(CPM[i]); CPM[i] = null; }
}

// (WARN BEFORE STRIKING: has the other given it cause to strike at once: it is hunting it, its young or a herd mate near it,
// or it has struck it, or it is fighting it in earnest)
function provoked(sim, a, p) {
  const t = p.target;
  if ((p.state === STALK || p.state === CHASE) && t !== null && (t === a || t.momRef === a || (t.lin === a.lin && Math.abs(t.x - a.x) + Math.abs(t.y - a.y) < 90))) return true;
  if (a.hitBy === p && sim.tick - a.hitAt < ST(12)) return true;
  return p.state === FIGHT && p.target === a && p.warnOf !== a;
}
// (is it moving toward it: its way points at it, within about sixty degrees)
const comingAt = (p, a, d) => p.v > 0.03 && ((a.x - p.x) * p.vx + (a.y - p.y) * p.vy) > 0.5 * p.v * d;
// (other water within `r` cells, on its own bank, out of the dangers it saw; the nearest such, or -1)
function saferWater(sim, a, r, k) {
  const w = sim.world, cx = a.cell % w.W, cy = (a.cell / w.W) | 0; let best = -1, bd = 1e9;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue;
    const c = ny * w.W + nx, d2 = dx * dx + dy * dy; if (d2 > r * r || d2 >= bd || !w.isWater(c)) continue;
    if (w.type[c] === DEEP) { let land = false; for (let q = 0; q < 8 && !land; q++) { const mx = nx + DX[q], my = ny + DY[q]; if (mx >= 0 && my >= 0 && mx < w.W && my < w.H) { const m = my * w.W + mx; land = !w.isWater(m) && (w.bank[m] === a.bank || a.bank === 2); } } if (!land) continue; }
    if (dangerAt((nx + 0.5) * CELL, (ny + 0.5) * CELL) * k > 0.4) continue;
    best = c; bd = d2;
  }
  return best;
}
const busyFighting = (m) => m.state === STALK || m.state === CHASE || m.state === FIGHT || m.state === SHOW || m.state === BOUT;
// (a male's partner in earshot, if it is not busy and not full, joins his hunt)
function callPartner(sim, a, prey) {
  const b = a.partner, tick = sim.tick; if (!b.alive || Math.hypot(b.x - a.x, b.y - a.y) > 50 + 110 * a.g[G.intelligence] || gaveUp(b, prey, tick)) return;
  if (b.state === FLEE || b.state === DRINK || b.state === STALK || b.state === CHASE || b.state === FEED || b.state === FIGHT || b.energy > b.eMax * (sim.T.preyChoice > 0 && sim.S.balance.fullRest ? sim.T.huntBelow : 0.85) || tick < b.cool || b.wind < 0.5) return;
  b.state = STALK; b.target = prey; b.food = null; b.why = 11; b.thinkAt = tick + ST(4); b.until = tick + ST(70); b.flank = 0; sim.tally[b.k].hunts++; wake(sim, b);
}
// (THE YOUNG MAY HELP HUNT: her young past "Young help hunt from" grown, in earshot, not busy and not full, join her hunt)
function callYoung(sim, a, prey) {
  const A = sim.animals, gr = sim.grid, R = 50 + 110 * a.g[G.intelligence], tick = sim.tick, T = sim.T;
  const bx0 = Math.max(0, ((a.x - R) / BUCKET) | 0), bx1 = Math.min(gr.gw - 1, ((a.x + R) / BUCKET) | 0), by0 = Math.max(0, ((a.y - R) / BUCKET) | 0), by1 = Math.min(gr.gh - 1, ((a.y + R) / BUCKET) | 0);
  for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (let j = gr.head[by * gr.gw + bx]; j >= 0; j = gr.next[j]) {
    const b = A[j]; if (b === a || !b.alive || b.grow >= 1 || b.grow < T.youngHunt || (b.momRef !== a && b.famRef !== a)) continue;
    if (b.state === FLEE || b.state === DRINK || b.state === STALK || b.state === CHASE || b.state === FEED || b.state === FIGHT || b.energy > b.eMax * 0.85 || tick < b.cool) continue;
    if (Math.hypot(b.x - a.x, b.y - a.y) > R || gaveUp(b, prey, tick)) continue;
    b.state = STALK; b.target = prey; b.food = null; b.why = 43; b.thinkAt = tick + ST(4); b.until = tick + ST(70); b.flank = 0; sim.tally[b.k].hunts++; sim.tally[b.k].youngJoined++; wake(sim, b);
  }
}
// (a trip to a carcass is over: what it got against the walk, and the hunter's tally of how its trips pay moves toward it.
// A trip that filled half its hunger or more after the walk paid in full; scraps, nothing, or being driven off, nothing)
function endTrip(sim, a, forHunt) {
  // (a trip it left for a hunt before it ate anything it learns nothing from: it did not see it through)
  if (forHunt && a.tripFood <= 0) { a.trip = null; if (a.grow >= 1) sim.tally[a.k].tripsLeft++; return; }
  const walk = a.moveK * a.tripD, pay = Math.max(0, Math.min(1, (a.tripFood - walk) / (0.5 * a.tripNeed + 1e-9)));
  a.carcPay += (pay - a.carcPay) * LEARN; a.trips++;
  if (a.grow >= 1) { const Y = sim.tally[a.k]; Y.trips++; Y.tripPay += pay; if (a.tripFood > 0) Y.tripsFed++; }
  a.trip = null;
}
// (BIGGER HUNTERS TAKE A KILL: a meat eater feeding at a carcass drives off the meat eaters of other kinds feeding at it, or
// coming to it, that weigh under "Bigger hunters take a kill" of its weight; they keep away from that carcass for half a day)
function driveFromKill(sim, a, c) {
  const A = sim.animals, gr = sim.grid, tick = sim.tick, R = 40, lim = a.m * sim.T.killRatio;
  const bx0 = Math.max(0, ((c.x - R) / BUCKET) | 0), bx1 = Math.min(gr.gw - 1, ((c.x + R) / BUCKET) | 0), by0 = Math.max(0, ((c.y - R) / BUCKET) | 0), by1 = Math.min(gr.gh - 1, ((c.y + R) / BUCKET) | 0);
  for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (let j = gr.head[by * gr.gw + bx]; j >= 0; j = gr.next[j]) {
    const b = A[j]; if (b === undefined || b === a || !b.alive || b.k === a.k || b.food !== c || b.m >= lim || (b.eats & B_MEAT) === 0 || (b.state !== FEED && b.state !== TO_FOOD)) continue;
    if (Math.hypot(b.x - c.x, b.y - c.y) > R) continue;
    driveOne(sim, a, b, c);
  }
}
function driveOne(sim, a, b, c) {
  const tick = sim.tick;
  if (PROBE !== null && PROBE.drove) PROBE.drove(a, b, c);   // (watch-only)
  b.state = FLEE; b.threat = a; b.food = null; b.target = null; b.why = 42; b.thinkAt = tick + ST(8); b.shunC = c; b.shunCT = tick + TPD / 2; wake(sim, b);
  sim.tally[a.k].droveOff++; sim.tally[b.k].drivenOff++;
}

// CALLS. The game's maker: "isn't it usually the male that is calling? Once we have the 3d models it would be cool to
// have them actually call." A call carries by the caller's size (bigger bodies call louder and lower) and is heard
// through the Hearing gene. Every call is kept for the page (a ring on the map; the game can play a sound for it) and
// counted in the run log by kind and reason. Who hears it and what they do:
//   a male's call: females of his kind (a ready one with no male in reach goes toward it), rival males (a holder goes
//   for a male calling on his ground; a male without ground challenges or keeps away), and hunters of other kinds,
//   which come to see: that is what calling costs;
//   a warning call: herd mates of the caller's kind, which grow watchful.
export const CALL_STEPS = 6;   // (old steps of SEEN action: how long a call is heard as just made)
export const callReachOf = (sim, a) => sim.T.callReach * Math.pow(Math.max(0.05, a.m) / 1000, 0.3);
export function makeCall(sim, a, why, about = null) {
  const T = sim.T, tick = sim.tick, A = sim.animals, gr = sim.grid, r = callReachOf(sim, a), far = r * 1.25;
  sim.tally[a.k].calls[why]++; a.calledAt = tick;
  sim.calls.push({ x: a.x, y: a.y, k: a.k, lin: a.lin, why, r, tick, id: a.id }); sim.callN++; if (sim.calls.length > 300) sim.calls.splice(0, sim.calls.length - 200);
  const bx0 = Math.max(0, ((a.x - far) / BUCKET) | 0), bx1 = Math.min(gr.gw - 1, ((a.x + far) / BUCKET) | 0), by0 = Math.max(0, ((a.y - far) / BUCKET) | 0), by1 = Math.min(gr.gh - 1, ((a.y + far) / BUCKET) | 0);
  const meat = (a.eats & B_MEAT) !== 0;
  for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (let j = gr.head[by * gr.gw + bx]; j >= 0; j = gr.next[j]) {
    const b = A[j]; if (b === undefined || b === a || !b.alive) continue;
    const d = Math.hypot(b.x - a.x, b.y - a.y); if (d > r * (0.25 + b.g[G.hearing])) continue;
    if (a.bank !== b.bank && a.bank !== 2 && b.bank !== 2 && !b.flies) continue;
    // (a call heard wakes the hearer that it concerns: it takes its next step at the next half-second)
    // (round twenty, "Raptors seek their own": a lone grown raptor that hears one of its species call notes where it is; round twenty-two: with
    // "Species keep to their own" off, any of its kind, as everywhere else, now that "Raptors keep with their pack" goes back to what it heard)
    if (T.raptorJoin > 0 && b.lin === a.lin && b.k === RAPTOR_K && b.grow >= 1 && b.loneT >= 0 && (T.ownSpecies <= 0 || b.form === a.form) && kinOk(b, a)) { b.kinX = a.x; b.kinY = a.y; b.kinT = tick; b.kinG = a.ground !== null ? a.ground : a.grp; }
    if (why === CALL_WARNING) { if (b.lin === a.lin && b.state !== FLEE) { b.wary = tick + DS(12); wake(sim, b); if (about !== null && T.herdAlarm > 0 && b.k === DUCK_K && about.alive) { b.alarmBy = about; b.alarmT = tick; } } continue; }
    // (round fourteen, "Species keep to their own": a call for a mate, or a male's call on his ground, is for its own species only; a
    // warning call is heard by the whole kind)
    if (b.lin === a.lin && T.ownSpecies > 0 && b.form !== a.form) continue;
    if (b.lin === a.lin && why === CALL_FEMALE) { if (b.sex === 0 && b.grow >= 1 && (tick !== b.fcallT || d < Math.hypot(b.fcallX - b.x, b.fcallY - b.y))) { b.fcallX = a.x; b.fcallY = a.y; b.fcallT = tick; b.fcaller = a; wake(sim, b); } continue; }
    if (b.lin === a.lin) {
      if (b.sex === 1 && b.grow >= 1 && b.gravid === 0 && b.nest === null) { if (tick !== b.callT || d < Math.hypot(b.callX - b.x, b.callY - b.y)) { b.callX = a.x; b.callY = a.y; b.callT = tick; b.caller = a; wake(sim, b); } }
      else if (b.sex === 0 && b.grow >= 1 && T.groundSize > 0 && b.g[G.territory] > HOLD_AT) { b.rivalCaller = a; b.rivalT = tick; wake(sim, b); }
    } else if ((b.eats & B_MEAT) !== 0 && !meat && b.grow > 0.15) { b.preyX = a.x; b.preyY = a.y; b.preyT = tick; wake(sim, b); }
  }
}
// (a herd mate close by has just given a warning call: no need for another)
function warnedNear(sim, a) {
  const C = sim.calls, tick = sim.tick;
  for (let i = C.length - 1; i >= 0; i--) { const c = C[i]; if (tick - c.tick > ST(CALL_STEPS)) break; if (c.why === CALL_WARNING && c.lin === a.lin && Math.abs(c.x - a.x) + Math.abs(c.y - a.y) < 80) return true; }
  return false;
}

// ---------------------------------------------------------------- doing it ----
export function stop(a) { a.v = 0; a.vx = 0; a.vy = 0; a.soar = false; }
// (round three: it turns where it stands to face `h`, unless that would swing its body into a trunk or boulder it is clear of now)
// (Mathozoic Island, slice 3: A BUILT FENCE, fence.js, is one more thing in a body's way, for every animal its STOPS names; sim.world.fence is null where none was ever put up)
const fenceFor = (w, a) => (w.fence !== null && w.fence.STOPS.walker(a) ? w.fence : null);
export function turnTo(sim, a, h) { const F = fenceFor(sim.world, a); if (F !== null && F.hits(a.x, a.y, h, a.bodyS, a.bodyR) > F.hits(a.x, a.y, a.h, a.bodyS, a.bodyR)) return; const O = sim.world.obstacles; if (O !== null && sim.T.trees > 0 && !a.flies && a.bodyS > 0.3 && PH.inObstacle(O, sim.T, a.x, a.y, h, a.bodyS, a.bodyR, a.m) && !PH.inObstacle(O, sim.T, a.x, a.y, a.h, a.bodyS, a.bodyR, a.m)) return; a.h = h; }
// (turn to face a point: at once as before, or with "Blows by angle" as fast as its body turns; how far it still has to turn)
export function face(sim, a, dx, dy, dt = 0.5) {
  // (round four: and a giant plant eater a pack is taking down turns as fast as its body can too, so the pack can reach its sides)
  const want = Math.atan2(dy, dx); if (!(sim.T.angles > 0) && !giantHunt(sim, a)) { a.h = want; return 0; }
  let dh = want - a.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; const tr = a.turn * 0.6 * dt;   // (a body standing its ground pivots slower than it turns on the move)
  turnTo(sim, a, a.h + (dh > tr ? tr : dh < -tr ? -tr : dh)); return Math.abs(dh) > tr ? Math.abs(dh) - tr : 0;
}
// (round nine, "Tail weapons strike behind": a kind whose weapon is on its tail (a club, spikes, a lash: species.js WEAPONS) fights tail first)
const tailOf = (T, a) => T.tailBlow > 0 && WEAPONS[SPECIES[a.k].weapon].tail === true;
// (is b in a's front, within about fifty degrees of where a faces)
function inFront(a, b) { let th = Math.atan2(b.y - a.y, b.x - a.x) - a.h; while (th > Math.PI) th -= 2 * Math.PI; while (th < -Math.PI) th += 2 * Math.PI; return (th < 0 ? -th : th) < 0.87; }
// (turn toward a heading as fast as its body can, and move at `pace` of its top speed for `dt` seconds, never more than `most`
// metres; deep water, the sea, ground too steep for it and the map's edge turn it aside. The real-time lab: a long step is
// walked in pieces of half a cell, so it never passes through what it could not walk; slopes slow it (world.js))
export function steer(sim, a, want, pace, most, dt) {
  const w = sim.world; HIT = false; if (a.tm !== null && a.tm.tame) want = folkRound(sim, a, want, most, dt);          // (a tame one goes round people, tame.js)
  let dh = want - a.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
  const tr = a.turn * (a.state === FLEE ? 2.2 : pace > 1.5 ? 1 : 1.7) * dt;   // (an animal running for its life spins round faster than one running something down)
  const h0 = a.h; a.h += dh > tr ? tr : dh < -tr ? -tr : dh;
  // (round three: and a body that has been held fast for a few steps running squeezes past: it may brush into a trunk to work its
  // way out, so a long body among trunks it cannot turn between is never locked there: a tyrant family died of thirst 50 m from
  // water so)
  WAS_IN = w.obstacles !== null && sim.T.trees > 0 && !a.flies ? a.blockN >= 3 || sim.tick < a.squeezeT || PH.inObstacle(w.obstacles, sim.T, a.x, a.y, h0, a.bodyS, a.bodyR, a.m) : true;
  const sx = a.x, sy = a.y;
  // (round three: a long body turning where it stands beside a trunk or boulder would swing into it: it turns as far as it can
  // without (the turn tried in halves), and turns the rest as it walks on; held fast a few steps, it squeezes round. On the joined
  // island it was first kept from turning at all (a raptor against a great boulder, facing it, never turned to the water 50 m off),
  // then pushed clear in one go, which threw a raptor among close trunks back a few metres each time it turned, round and round)
  if (w.obstacles !== null && sim.T.trees > 0 && !a.flies && a.bodyS > 0.3 && a.blockN < 3 && !(sim.tick < a.squeezeT) && Math.abs(a.h - h0) > 0.05 && PH.inObstacle(w.obstacles, sim.T, a.x, a.y, a.h, a.bodyS, a.bodyR, a.m) && !PH.inObstacle(w.obstacles, sim.T, a.x, a.y, h0, a.bodyS, a.bodyR, a.m)) {
    let lo = 0, hi = 1; const full = a.h - h0;
    for (let k = 0; k < 6; k++) { const mid = (lo + hi) / 2; if (PH.inObstacle(w.obstacles, sim.T, a.x, a.y, h0 + full * mid, a.bodyS, a.bodyR, a.m)) hi = mid; else lo = mid; }
    // (where it can hardly turn at all, it turns fully and steps aside to make room, at most a metre (its step drawn from there):
    // turned only part way among close trunks a raptor walked up and down beside one, never facing the water, and died of thirst)
    a.h = h0 + full * lo;
    if (lo < 0.5) { const want = h0 + full; nNB = 0; if (outOfTrees(w.obstacles, sim.T, a, a.x, a.y, want) && Math.hypot(BX - a.x, BY - a.y) < 1 && w.canWalk(BX, BY, a) && !(w.fence !== null && w.fence.crosses(a.x, a.y, BX, BY))) { a.h = want; a.x = a.x0 = BX; a.y = a.y0 = BY; } } }
  // (a fence beside it: it turns as far as its body has room to, and the rest as it walks on)
  const F = fenceFor(w, a), beside = F !== null && F.beside(a.x, a.y, a.bodyS + a.bodyR + 12);
  if (beside && a.h !== h0 && F.hits(a.x, a.y, a.h, a.bodyS, a.bodyR) > F.hits(a.x, a.y, h0, a.bodyS, a.bodyR)) turnBeside(w, F, a, h0);
  let v = speedFor(sim, a, pace);
  if (sim.S.balance.refuges && !a.flies) v *= 1 - a.forestK * w.forest[a.cell];   // (round eleven: a flyer goes over the trees)
  // (THE ISLAND'S SLOPES: uphill or down, a slope slows it (a third as fast at 30 degrees) and costs it more a metre (live))
  const sl = w.slopeAt(a.x, a.y); a.climb = sl; if (sl > 0 && !a.flies) v *= Math.max(0.35, 1 - sl / 45);
  // (round thirteen: standing in the sea it wades, no faster than it walks (only a wader, with "The fisher and the flyers fish the sea" on))
  if (a.wade > 0 && !a.flies && v > a.walk && w.seaDepth(a.x, a.y) > 0) v = a.walk;
  if (a.inW > 0 && w.wade().depth(a.x, a.y) > 0) { const m = a.walk * (a.k === FISHER_K ? IN_OWN : IN_HUNT); if (v > m) v = m; }   // (round twenty-seven: in the water a young fisher is at home; a land hunter pushes through it)
  if (dh > 1.3 || dh < -1.3) v *= 0.45;
  let go = v * dt; if (go > most) go = most;
  // (round two: on the island in pieces of half a fine cell (about 2 m), not half a 20 m cell: a 10 m piece could hop a band of
  // cliff or lake shore a few metres wide, into a pocket of ground it could never walk out of; round one's tyrants were found so)
  // (round three: with trees and boulders that block, pieces no longer than 0.4 m and 0.4 of its half width (round three, on the joined island), so a body sliding round a
  // trunk follows its curve, and the straight line the page draws for the step hardly cuts into it)
  const bodyOn = bodiesOn(sim, a), piece = w.island ? (bodyOn && w.obstacles !== null && sim.T.trees > 0 ? Math.min(w.islandInfo.fineCell * 0.5, 0.4 + 0.4 * a.bodyR, beside ? 0.1 + 0.8 * a.bodyR : 9) : w.islandInfo.fineCell * 0.5) : CELL / 2;
  if (bodyOn) near(sim, a, v * dt + 20);
  let x = a.x, y = a.y, h = a.h;
  // (round three: an animal standing where it cannot stand (grown past a tonne on ground steep enough for a lighter body, so its
  // limit fell from 38 degrees to 35) scrambles off: any ground a light body could stand on will do, until it is on its own ground
  // again. A three-horn on the joined island stood eight years on one steep spot so, starving)
  // (on ground too steep even for a light body (pushed onto a cliff ledge), any land no steeper than where it stands will do)
  const stranded = STRANDED = w.island && !a.flies && !w.canWalk(x, y, a), slope0 = SLOPE0 = stranded ? w.slopeAt(x, y) : 0, cliff = CLIFF = stranded && !w.canWalk(x, y, LIGHT);
  // (round twenty-four, with "Walks find their way out": standing in a lake or the sea where it cannot stand (hatched
  // there, before the hatching rule; shoved in), it wades out toward the nearest ground it can stand on (see goTo): "no steeper than
  // where it stands" let it nowhere, the water being flat. And on its way out of a pocket it outgrew (world.js findPath, `outKg`), it
  // walks by the lighter body's ground it came in by)
  const wet = INWATER = stranded && sim.T.routeCorner > 0 && !w.landAt(x, y), outKg = OUTKG = OUT_NEXT; OUT_NEXT = 0; OUTB.m = outKg;
  const can = (px, py) => w.canWalk(px, py, a) || (stranded && (wet || w.canWalk(px, py, LIGHT) || (cliff && w.landAt(px, py) && w.slopeAt(px, py) <= slope0))) || (outKg > 0 && w.canWalk(px, py, OUTB));
  const amongTrees = w.obstacles !== null && sim.T.trees > 0;
  while (go > 1e-6) {
    const s = go < piece ? go : piece; let nx = x + Math.cos(h) * s, ny = y + Math.sin(h) * s, bent = false;
    if (!can(nx, ny)) { bent = true; HIT = true;
      // (round twenty-seven, "It sees the edge coming": still turning toward an open way, it turns the rest where it stands, not a wide swing aside and back)
      if (sim.T.fleeRound > 0 && a.state === FLEE && Math.abs(Math.sin((want - h) / 2)) > 0.02 && can(x + Math.cos(want) * s, y + Math.sin(want) * s)) break;
      let ok = false, h2 = h;
      // (round twenty-seven, "It sees the edge coming": one running from a hunter turns aside toward the way it chose to run, see fleeWay)
      const sd = sim.T.fleeRound > 0 && a.state === FLEE ? (Math.sin(want - h) >= 0 ? 1 : -1) : 1;
      for (let k = 0; k < 6 && !ok; k++) { h2 = h + TURNS[k] * sd; nx = x + Math.cos(h2) * s; ny = y + Math.sin(h2) * s; ok = can(nx, ny); }
      if (!ok) { a.h += 2.6; if (a.h > Math.PI) a.h -= 2 * Math.PI; break; }
      h = h2; a.h = h;
    }
    if (bodyOn) { a.x = x; a.y = y;
      // (round three: a piece it cannot take for a trunk or a body, it tries turned a little either way first, as for a cliff edge)
      if (!bump(sim, a, nx, ny, h)) { let ok = false; for (let k = 0; k < 4 && !ok; k++) { const h2 = h + TURNS[k], mx = x + Math.cos(h2) * s, my = y + Math.sin(h2) * s; if (can(mx, my) && bump(sim, a, mx, my, h2)) { ok = true; h = h2; a.h = h2; bent = true; } } if (!ok) break; }
      nx = BX; ny = BY; if (PUSHED) bent = true;
      // (round three: a piece that slid along a trunk or boulder ends the step there, so the straight line the page draws it along,
      // from where the step began to where it ended, never cuts through the trunk it went round)
      // (and among trees, so does a piece turned aside or pushed by another body: the step is drawn straight, so it bends nowhere)
      if (SLID || (bent && amongTrees && go > s)) { x = nx; y = ny; go -= s; SHORT = Math.max(TICK, (v * dt - go) / Math.max(0.01, v)); break; } }
    x = nx; y = ny; go -= s;
  }
  // (round three: whatever turned it on the way (a cliff edge, a body that would not give), it never ends a step inside a trunk or
  // boulder it was clear of when the step began: it keeps its old heading there, or stays where it was)
  if (!WAS_IN && !a.flies && PH.inObstacle(w.obstacles, sim.T, x, y, a.h, a.bodyS, a.bodyR, a.m)) { if (!PH.inObstacle(w.obstacles, sim.T, x, y, h0, a.bodyS, a.bodyR, a.m)) a.h = h0; else { x = a.x0; y = a.y0; a.h = h0; } }
  // (the page draws the step as one straight line: it may not cross a fence)
  if (beside && F.crosses(a.x0, a.y0, x, y)) { x = sx; y = sy; }
  { const want = Math.min(v * dt, most); if (want > 0.05 && Math.hypot(x - sx, y - sy) < 0.1 * want) a.blockN++; else a.blockN = 0; }
  a.x = x; a.y = y; a.v = v;
  if (a.inW > 0 && a.why !== WHY_WADE_IN && !((a.state === CHASE || a.state === STALK) && a.target !== null && a.target.inW > 0) && w.wade().depth(x, y) <= 0) a.inW = 0;   // (round twenty-seven: out of the water again)
  a.cell = w.cellAt(x, y); a.bank = w.bank[a.cell];
}
function turnBeside(w, F, a, h0) {
  const full = a.h - h0, at = F.hits(a.x, a.y, h0, a.bodyS, a.bodyR) + 0.02; if (F.push(a.x, a.y, a.x, a.y, a.h, a.bodyS, a.bodyR) && Math.hypot(F.x - a.x, F.y - a.y) < 0.6 && w.canWalk(F.x, F.y, a) && !F.crosses(a.x0, a.y0, F.x, F.y) && F.hits(F.x, F.y, a.h, a.bodyS, a.bodyR) < 0.02) { a.x = F.x; a.y = F.y; return; }
  let lo = 0, hi = 1; for (let k = 0; k < 6; k++) { const mid = (lo + hi) / 2; if (F.hits(a.x, a.y, h0 + full * mid, a.bodyS, a.bodyR) > at) hi = mid; else lo = mid; } a.h = h0 + full * lo;
}
const TURNS = [0.7, -0.7, 1.4, -1.4, 2.2, -2.2], LIGHT = { m: 50, flies: false };
// BODIES, TREES AND ROCKS (round two; physics.js). Each piece of a walk is checked against the trunks and boulders round it (it
// slides along them) and the bodies round it: where two bodies meet they are pushed apart, the lighter moved more, so a walker
// slides past another or shoves it, by weight; a mother standing between a hunter and her young is in its way.
// (round eleven: a body under TINY kg (the small mammals, the little scavengers) neither shoves nor is shoved: two small mammals
// that met on their way to water pushed each other back and forth on one spot for half a day; small things scamper past)
const TINY = 5;
const bodiesOn = (sim, a) => !a.flies && sim.T.bodies > 0 && a.bodyR > 0;   // (a tiny body still goes round the trunks and boulders: only the bodies it meets are left out, in near)
let HIT = false;   // (round twenty-four: the last steer met ground it cannot walk)
let INWATER = false, OUTKG = 0, OUT_NEXT = 0; const OUTB = { m: 0, flies: false };   // (round twenty-four: see steer)
const NB = []; let nNB = 0, BX = 0, BY = 0, SLID = false, WAS_IN = true, SHORT = 0, STRANDED = false, PUSHED = false, CLIFF = false, SLOPE0 = 0;   // (SHORT: seconds a step that slid along a trunk took, so it ends there and the next begins)   // (WAS_IN: it stood inside a trunk or boulder before this step began: then it may be pushed about in it, to work its way out)
// (the bodies near it: those within `r` metres more than their own size, where each is right now)
function near(sim, a, r) {
  const gr = sim.grid, A = sim.animals, tick = sim.tick, R = r + a.bodyS + a.bodyR + 14; nNB = 0;
  if (a.m < TINY) return;   // (round eleven: a tiny body meets no bodies)
  const bx0 = Math.max(0, ((a.x - R) / BUCKET) | 0), bx1 = Math.min(gr.gw - 1, ((a.x + R) / BUCKET) | 0), by0 = Math.max(0, ((a.y - R) / BUCKET) | 0), by1 = Math.min(gr.gh - 1, ((a.y + R) / BUCKET) | 0);
  for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (let j = gr.head[by * gr.gw + bx]; j >= 0; j = gr.next[j]) {
    const b = A[j]; if (b === undefined || b === a || !b.alive || b.flies || !(b.bodyR > 0) || b.m < TINY) continue;
    if (Math.abs(b.x - a.x) > R + 40 || Math.abs(b.y - a.y) > R + 40) continue; NB[nNB++] = b; }
}
// (where a body is at this tick: where its step began, moved on along its step)
function nowAt(sim, b) { let f = (sim.tick - b.last) * TICK, e = (b.next - b.last) * TICK; if (f > e) f = e; if (f < 0) f = 0; return f; }
// (it would stand at nx, ny facing h: pushed out of the trunks and boulders in its way, and apart from the bodies it meets; the
// other body is shoved by its share, if it can stand where that puts it. BX, BY: where it ends up; false if it cannot go on)
function bump(sim, a, nx, ny, h) {
  const w = sim.world, T = sim.T, O = w.obstacles, s = a.bodyS, r = a.bodyR; let pushed = false; SLID = false;
  // (round three: held fast for a few steps running, it pushes past the trunk, bending it: see steer)
  // (inside a trunk already, or held fast and squeezing past, it goes on through the trunks, never through a boulder)
  const trees = O !== null && T.trees > 0, squeeze = WAS_IN;
  if (trees) { if (!outOfTrees(O, T, a, nx, ny, h, squeeze)) return false; if (squeeze) a.squeezeT = sim.tick; nx = BX; ny = BY; if (!(w.canWalk(nx, ny, a) || (STRANDED && (INWATER || w.canWalk(nx, ny, LIGHT) || (CLIFF && w.landAt(nx, ny) && w.slopeAt(nx, ny) <= SLOPE0))) || (OUTKG > 0 && w.canWalk(nx, ny, OUTB)))) return false; }
  const F = fenceFor(w, a); if (F !== null && !byFence(w, F, a, nx, ny, h)) return false; if (F !== null) { nx = BX; ny = BY; }
  for (let i = 0; i < nNB; i++) {
    const b = NB[i]; if (!b.alive) continue; const f = nowAt(sim, b), bx = b.x0 + b.vx * f, by = b.y0 + b.vy * f;
    const d = overlap(nx, ny, h, s, r, bx, by, b.h, b.bodyS, b.bodyR); if (d <= 0) continue;
    const ux = PH.NX, uy = PH.NY, share = b.m / (a.m + b.m);
    // (it is pushed back by the other's share; the other is shoved by its own, unless that would put it where it cannot stand)
    // (round three: or into a trunk or boulder that stops it: round two's shove did not ask the trees, and a big body shoved by
    // another could end up inside a trunk)
    const bsx = -ux * d * (1 - share), bsy = -uy * d * (1 - share);
    // (round three: and where its step ends too, which is where the shove is added: checking only where it is drawn now let a body
    // be shoved onto a cliff ledge it could not walk off, and a raptor died of thirst on one)
    if (w.canWalk(bx + bsx, by + bsy, b) && w.canWalk(b.x + bsx, b.y + bsy, b) && !(trees && PH.inObstacle(O, T, b.x + bsx, b.y + bsy, b.h, b.bodyS, b.bodyR, b.m) && !PH.inObstacle(O, T, b.x, b.y, b.h, b.bodyS, b.bodyR, b.m)) && !(F !== null && (F.crosses(b.x0, b.y0, b.x + bsx, b.y + bsy) || F.crosses(b.x, b.y, b.x + bsx, b.y + bsy) || F.crosses(b.x0, b.y0, b.x0 + bsx, b.y0 + bsy) || F.crosses(b.x0 + bsx, b.y0 + bsy, b.x + bsx, b.y + bsy) || F.hits(b.x + bsx, b.y + bsy, b.h, b.bodyS, b.bodyR) > F.hits(b.x, b.y, b.h, b.bodyS, b.bodyR)))) { b.x += bsx; b.y += bsy; b.x0 += bsx; b.y0 += bsy; nx += ux * d * share; ny += uy * d * share; }
    else { nx += ux * d; ny += uy * d; }
    sim.tally[a.k].shoves++; pushed = true;
  }
  if (!(w.canWalk(nx, ny, a) || (STRANDED && (INWATER || w.canWalk(nx, ny, LIGHT) || (CLIFF && w.landAt(nx, ny) && w.slopeAt(nx, ny) <= SLOPE0))) || (OUTKG > 0 && w.canWalk(nx, ny, OUTB)))) return false;
  // (round three: a body pushed by another toward a trunk is pushed out of the trunk again: trunks are hard, bodies give, so a few
  // big bodies crowding among trees work their way past each other and do not lock fast; still inside one, it stays where it was)
  if (pushed && trees) { const sl = SLID; if (!outOfTrees(O, T, a, nx, ny, h, squeeze)) return false; nx = BX; ny = BY; SLID = SLID || sl; if (!(w.canWalk(nx, ny, a) || (STRANDED && (INWATER || w.canWalk(nx, ny, LIGHT) || (CLIFF && w.landAt(nx, ny) && w.slopeAt(nx, ny) <= SLOPE0))) || (OUTKG > 0 && w.canWalk(nx, ny, OUTB)))) return false; }
  if (pushed && F !== null) { if (!byFence(w, F, a, nx, ny, h)) return false; nx = BX; ny = BY; }
  BX = nx; BY = ny; PUSHED = pushed; return true;
}
// (its middle, on its way from where it is to nx, ny, kept on its own side of a built fence, and its body pushed out of it: BX, BY; false if there is no room. One that is in it already (built round it, grown into it) may move as long as it gets no deeper)
function byFence(w, F, a, nx, ny, h) {
  const s = a.bodyS, r = a.bodyR; BX = nx; BY = ny; if (!F.beside(nx, ny, s + r + 3)) return true;
  for (let k = 0; k < 4; k++) { if (!F.push(a.x, a.y, BX, BY, h, s, r)) break; BX = F.x; BY = F.y; SLID = HIT = true; }
  if (F.crosses(a.x, a.y, BX, BY) || ((BX !== nx || BY !== ny) && !w.canWalk(BX, BY, a))) return false; const deep = F.hits(BX, BY, h, s, r); return deep === 0 || deep <= F.hits(a.x, a.y, a.h, s, r) + 1e-6;
}
// (round three: a body at nx, ny facing h pushed out of the trunks and boulders it cannot pass, in up to three passes (a push out
// of one can push it into the next in a thick stand); BX, BY where it ends; false if it is still inside one)
function outOfTrees(O, T, a, nx, ny, h, squeeze = false) {
  // (squeezing past (see steer), a body bends the trunks it is between but never passes through a boulder)
  const s = a.bodyS, r = a.bodyR, R = s + r + 10, i0 = Math.max(0, ((nx - R) / OB) | 0), i1 = Math.min(O.gw - 1, ((nx + R) / OB) | 0), j0 = Math.max(0, ((ny - R) / OB) | 0), j1 = Math.min(O.gw - 1, ((ny + R) / OB) | 0);
  const tp = PH.trunkPass(a.m, T), rp = PH.rockPass(a.m, T);
  let deep = false;
  for (let pass = 0; pass < 4; pass++) { deep = false;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = j * O.gw + i; for (let k = O.start[c]; k < O.start[c + 1]; k++) { const o = O.list[k]; if (O.kind[o] === 0 ? squeeze || !(O.r[o] > tp) : !(O.tall[o] > rp)) continue; if (!PH.mayTouch(O, o, nx, ny, s + r)) continue;
      const d = overlapCircle(nx, ny, h, s, r, O.x[o], O.y[o], O.r[o]); if (d > 0.005) { nx += PH.NX * (d + 0.01); ny += PH.NY * (d + 0.01); SLID = true; deep = true; } } }
    if (!deep) break; }
  BX = nx; BY = ny;
  return !deep;
}
// (after a step: a body standing still is kept apart from the bodies that came into it)
function settle(sim, a) {
  // (round three: a body that stopped inside a trunk (the end of a squeeze past) works itself out of it where it stands)
  const O0 = sim.world.obstacles;
  if (O0 !== null && sim.T.trees > 0 && !a.flies && PH.inObstacle(O0, sim.T, a.x, a.y, a.h, a.bodyS, a.bodyR, a.m) && outOfTrees(O0, sim.T, a, a.x, a.y, a.h, false) && sim.world.canWalk(BX, BY, a) && !(sim.world.fence !== null && (sim.world.fence.crosses(a.x, a.y, BX, BY) || sim.world.fence.crosses(a.x0, a.y0, BX, BY)))) { a.x = BX; a.y = BY; const w = sim.world; a.cell = w.cellAt(a.x, a.y); a.bank = w.bank[a.cell]; }
  { const w = sim.world, F = fenceFor(w, a); if (F !== null && F.hits(a.x, a.y, a.h, a.bodyS, a.bodyR) > 0) { OUTKG = 0; if (byFence(w, F, a, a.x, a.y, a.h) && !F.crosses(a.x0, a.y0, BX, BY)) { a.x = BX; a.y = BY; a.cell = w.cellAt(a.x, a.y); a.bank = w.bank[a.cell]; } } }
  near(sim, a, 4); if (nNB === 0) return; STRANDED = false; CLIFF = false; INWATER = false; OUTKG = 0;
  const O = sim.world.obstacles; WAS_IN = O !== null && sim.T.trees > 0 ? PH.inObstacle(O, sim.T, a.x, a.y, a.h, a.bodyS, a.bodyR, a.m) : true;
  if (bump(sim, a, a.x, a.y, a.h) && !(sim.world.fence !== null && sim.world.fence.crosses(a.x0, a.y0, BX, BY))) { a.x = BX; a.y = BY; const w = sim.world; a.cell = w.cellAt(a.x, a.y); a.bank = w.bank[a.cell]; }
}
// (is the straight way to a point walkable for the next 120 m)
// (round twenty-four, with "Walks find their way out": where a hunter goes to see about a call it heard (CSX, CSY): on its
// own stretch of ground, the nearest spot to the call in that 20 m square; none there, or no farther than 30 m from where it stands
// (it is as near as it can get), and it does not go. Four raptors of one pack stood twelve days on a lake's shore so, the calls coming
// from across the water, and starved. At 0 the call's place, as before)
let CSX = 0, CSY = 0;
// (round twenty-four, with "Walks find their way out": where a herd moving off after a kill goes (offX, offY): 450 m on from the kill, away from it,
// or as far as its own ground goes that way (back toward the kill in 30 m steps to the first spot it can walk on its own stretch); none, where it is.
// Before, the spot was taken as it fell, in the sea or beyond a cliff: herds of runners, duck-bills and plate-backs stood a day so, finding no way there)
function offOwn(w, a, ex, ey, ux, uy) { const own = w.stretchAt(a.x, a.y, a.m);
  for (let r = 450; r >= 30; r -= 30) { const px = Math.max(4, Math.min(w.width - 4, ex + ux * r)), py = Math.max(4, Math.min(w.height - 4, ey + uy * r)); if (w.canWalk(px, py, a) && w.stretchAt(px, py, a.m) === own) { a.offX = px; a.offY = py; return; } }
  a.offX = a.x; a.offY = a.y; }
function callSpot(sim, a) { CSX = a.preyX; CSY = a.preyY; const w = sim.world; if (!(sim.T.routeCorner > 0) || !w.island || a.flies) return true;
  if (w.canWalk(CSX, CSY, a) && w.stretchAt(CSX, CSY, a.m) === w.stretchAt(a.x, a.y, a.m)) return true;
  const q = w.reachIn(w.cellAt(CSX, CSY), a.x, a.y, a.m); if (q === null || Math.abs(q[0] - a.x) + Math.abs(q[1] - a.y) <= 30) return false; CSX = q[0]; CSY = q[1]; return true; }
function clearWay(w, a, tx, ty, d, open = false) {   // (round twenty-four: `open`, cell by cell (world.js lineExact))
  const n = Math.ceil(Math.min(d, 120) / 4), ux = (tx - a.x) / d, uy = (ty - a.y) / d; for (let k = 1; k <= n; k++) if (!w.canWalk(a.x + ux * k * 4, a.y + uy * k * 4, a)) return false;
  // (round two: on the island the fine cells say whether the trees and boulders leave its body room that way too)
  if (w.island && w.obstacles !== null) { const e = Math.min(d, 120); return w.clearLine(a.x, a.y, a.x + ux * e, a.y + uy * e, a.m, open); } return true; }
function noWay(sim, a, tx, ty) { a.noWayT = sim.tick; a.noWayX = tx; a.noWayY = ty; a.noWayAx = a.x; a.noWayAy = a.y; a.route = null; }
export function goTo(sim, a, tx, ty, pace, dt) {
  const dx = tx - a.x, dy = ty - a.y, d = Math.sqrt(dx * dx + dy * dy);
  a.soar = a.flies && d > SOAR_D && pace < FLAT;
  if (d < 1.5) { stop(a); a.route = null; return d; }
  // (round four, found by watching: a raptor heading for a carcass on a steep slope among trunks stepped half a metre forward and
  // half a metre back for most of a day; it was never still, so "stuck on its way" never fired. Now one on its way to the same place
  // that has not got 3 m from where it was half a minute ago is as good as there if within reach, and otherwise has no way from here)
  if (!a.flies) {
    // (and held so twice running wherever it was going, it is wedged among trunks and squeezes out for a while, brushing past them, as
    // round three let a body held fast a few steps running: a nine-tonne three-horn swayed in place between trunks for half a day)
    const t = sim.tick, moved = Math.hypot(a.x - a.progX, a.y - a.progY) > 3; if (moved) a.wedged = 0;
    if (!(t - a.progLast <= secs(5)) || Math.abs(a.progTx - tx) + Math.abs(a.progTy - ty) > 10 || moved) { a.progT = t; a.progX = a.x; a.progY = a.y; a.progTx = tx; a.progTy = ty; }
    a.progLast = t;
    if (t - a.progT > secs(30) && a.v > 0.05) { a.progT = t; a.progX = a.x; a.progY = a.y; if (++a.wedged >= 2) { a.wedged = 0; a.squeezeT = t + secs(20); }
      if (d <= a.reachD + 4) { stop(a); a.route = null; return d; } stop(a); noWay(sim, a, tx, ty); return -1; }
  }
  // (round twenty-seven: in the water it went into to be safe, or after one there: out by the way it is shortest, then on)
  if (a.inW > 0) { const W0 = sim.world.wade(); if (W0.depth(a.x, a.y) > 0) { const p = W0.on(W0.out(a.m), a.x, a.y, 8); if (p !== null) { a.route = null; steer(sim, a, Math.atan2(p[1] - a.y, p[0] - a.x), pace, Math.hypot(p[0] - a.x, p[1] - a.y) + 0.5, dt); return d; } } else a.inW = 0; }
  let want = Math.atan2(dy, dx);
  // (A WAY ROUND, on the island: brought forward from round two, because animals walked into the cliffs and the shore and stayed.
  // When the straight way is blocked within the next 120 m it follows a path from RMRF's path finder (world.js findPath), turn
  // by turn; a place it cannot reach at all it walks as near as it can get, and then thinks again)
  const w = sim.world;
  // (round three, on the joined island: standing where it cannot stand (see steer), it first scrambles to the nearest ground it can:
  // the way round starts only from ground its body may stand on, so a stranded three-horn asked for ways for ever and never moved)
  if (w.island && !a.flies && !w.canWalk(a.x, a.y, a)) { const p = w.nearOpen(a.x, a.y, a.m); if (p !== null) { a.route = null; steer(sim, a, Math.atan2(p[1] - a.y, p[0] - a.x), pace, Math.hypot(p[0] - a.x, p[1] - a.y) + 0.5, dt); return d; } }
  if (w.island && !a.flies) {
    if (a.route !== null && (Math.abs(a.routeX - tx) > 15 || Math.abs(a.routeY - ty) > 15)) a.route = null;
    // (round two: where it has just found there is no way, from where it stands, it does not search again for a while)
    if (a.route === null && sim.tick - a.noWayT < ST(12) && Math.abs(a.noWayX - tx) + Math.abs(a.noWayY - ty) < 10 && Math.abs(a.noWayAx - a.x) + Math.abs(a.noWayAy - a.y) < 5) { stop(a); return -1; }
    if (a.route === null && !clearWay(w, a, tx, ty, d, sim.T.routeCorner > 0)) { a.route = w.findPath(a.x, a.y, tx, ty, a.m, sim.T.routeCorner > 0) || []; a.routeX = tx; a.routeY = ty; a.routeK = 0; sim.paths = (sim.paths || 0) + 1; }
    // (round three: a way that ends short of the place, within its reach of it (a carcass on ground too steep for it, a trunk beside
    // a mate), is as good as there: round two's big hunters stood a few metres from a carcass told "no way" and went hungry)
    if (a.route !== null && a.route.length === 0) { stop(a); if (d <= a.reachD + 4) { a.route = null; return d; } noWay(sim, a, tx, ty); return -1; }   // (nowhere to go from here that way: it thinks again)
    if (a.route !== null && a.route.length) {
      // (it counts a point of its way as passed once within 6 m of it. ROUND TWENTY-FOUR, "Walks find their way out"
      // (`routeCorner`): a raptor stood a day and more on one spot in the corner of a ledge, cliff to her east and south. Her way's first
      // point, just round the corner to the north-east, was under 6 m off, so she counted it passed and walked straight for the next,
      // which lay beyond the cliff: every step met the cliff, turned her about, and the 30-second check told her "no way"; she asked
      // again, got the same way, and did the same, for days. With it on, a point under 6 m off counts as passed only when the straight
      // line on to the next point (or, for the last, to where it is going) is open for its size of body, the same test that drew the
      // way; otherwise it walks to that point first, right up to it)
      const R = a.route, rc = sim.T.routeCorner > 0; let hold = false;
      while (a.routeK < R.length && Math.hypot(R[a.routeK][0] - a.x, R[a.routeK][1] - a.y) < 6) {
        if (rc && Math.hypot(R[a.routeK][0] - a.x, R[a.routeK][1] - a.y) >= Math.max(1, a.bodyS)) { const q = a.routeK + 1 < R.length ? R[a.routeK + 1] : null, qx = q !== null ? q[0] : tx, qy = q !== null ? q[1] : ty; if (!w.clearLine(a.x, a.y, qx, qy, a.m, true)) { hold = true; break; } }
        a.routeK++; }
      if (a.routeK >= R.length) { const reached = R.reached; a.route = null; if (!reached) { stop(a); if (d <= a.reachD + 4) return d; noWay(sim, a, tx, ty); return -1; } }
      else { const p = R[a.routeK], pd = Math.hypot(p[0] - a.x, p[1] - a.y), x0 = a.x, y0 = a.y; if (R.outKg > 0) OUT_NEXT = R.outKg; steer(sim, a, Math.atan2(p[1] - a.y, p[0] - a.x), pace, hold ? pd : Math.min(d, pd + 4), dt);
        // (round twenty-four, with "Walks find their way out": ground it cannot walk turned it on this step, and the straight
        // line from where it now stands to the point it walks for crosses such ground (shoved off its line, or the line was never open
        // from here): it finds its way again from where it stands, at most once in ten seconds. A young mid hunter walked to and fro
        // 4 m below a ledge for a day so, each step turned back by the cliff, never still enough for the other checks to fire)
        if (rc && HIT && !(sim.tick - a.reRouteT < secs(10)) && !w.clearLine(a.x, a.y, p[0], p[1], a.m, true)) { a.reRouteT = sim.tick; a.route = null; return d; }
        // (and one walking up to a turn of its way that its body cannot get nearer (a tyrant came no nearer than a metre to the middle of its own
        // cell, a steep cell beside it): the turn counts as passed, and it goes on from where it is)
        if (rc && hold && HIT) a.routeK++;
        // (stuck on its way: after a few steps that got it nowhere it finds its way again from where it is, and then thinks again)
        if (Math.hypot(a.x - x0, a.y - y0) < 0.05 * a.walk * dt) { if (++a.stuckN >= 4) { a.stuckN = 0; a.route = null; a.thinkAt = sim.tick; } } else a.stuckN = 0;
        return d; }
    }
  }
  // (it walks round an animal it gives a wide berth to, when where it is going lies beyond that animal)
  const s = a.shun;
  if (s !== null && s.alive) {
    const sx = s.x - a.x, sy = s.y - a.y, sd = Math.sqrt(sx * sx + sy * sy);
    if (sd < a.shunR + a.v * STEP_S && sd < d) { const to = Math.atan2(sy, sx); let off = want - to; while (off > Math.PI) off -= 2 * Math.PI; while (off < -Math.PI) off += 2 * Math.PI; if (off < 1.6 && off > -1.6) want = to + (off >= 0 ? 1.6 : -1.6); }
  }
  steer(sim, a, want, pace, d, dt);
  return d;
}

// ---- doing it, for the `dt` seconds of its step ----
function act(sim, a, dt) {
  const T = sim.T, tick = sim.tick;
  switch (a.state) {
    case GRAZE: stop(a); if (eatHere(sim, a, dt) < 0.02 || a.energy >= a.eMax * 0.985) a.thinkAt = tick; break;
    case FISHING: {
      // (round thirteen: the fisher wades out to its spot in the shallow sea first, then fishes there)
      if (a.seaSpot >= 0 && !a.flies && sim.sea !== null && sim.sea.spots !== null) { const P = sim.sea.spots, i = a.seaSpot, dx = P.x[i] - a.x, dy = P.y[i] - a.y, d = Math.hypot(dx, dy);
        if (d > 1.5) { const x0 = a.x, y0 = a.y; steer(sim, a, Math.atan2(dy, dx), WALK, d, dt);
          if (Math.hypot(a.x - x0, a.y - y0) < 0.05 * a.walk * dt) { if (++a.stuckN >= 4) { a.stuckN = 0; a.seaShun = i; a.seaShunT = tick + TPD / 2; a.seaSpot = -1; a.thinkAt = tick; } } else a.stuckN = 0;
          break; } }
      stop(a); const w = sim.world, c = a.fishC >= 0 && w.cap[FISH][a.fishC] > 0 ? a.fishC : w.water().near[a.cell]; if (c < 0) { a.thinkAt = tick; break; }
      const amt = w.amt[FISH][c]; let kg = a.bite * dt / 60 * DAYX * 1.5 * a.eatK * amt / (amt + 20); if (kg > amt) kg = amt;
      w.amt[FISH][c] = amt - kg; const fishFood = kg * QUAL[4] * PLANT_KCAL * a.eff[4] * ANIMAL_FOOD; gain(sim, a, fishFood, WET[4]);
      if (w.nod[c] === 1) sim.tally[a.k].seaFishFood += fishFood;   // (round thirteen: fish from the sea)
      if (a.energy >= a.eMax * 0.985 || amt < 3) a.thinkAt = tick;
      break;
    }
    // (GULPS COUNT THE DAY'S MULTIPLE: it drinks at its real rate, each gulp counted as the day clock runs faster than real)
    case DRINK: { stop(a); const add = Math.min(1 - a.water, sim.drinkSec * dt); a.water += add; if (a.state !== a.was) drinkAt(sim, a); a.drankAt = tick; if (a.water >= 0.999) { a.water = 1; a.thinkAt = tick; } break; }
    case REST: case IDLE: stop(a); break;
    case CALLING: stop(a); if (tick >= a.until) a.thinkAt = tick; break;
    case TO_WATER: case WANDER: case HERD: case GUARD: case SEEK: case CROSS: {
      const gd = goTo(sim, a, a.tx, a.ty, a.pace, dt);
      // (round three: a home it finds no way back to (it was driven off across a cliff, or out over ground too steep to climb back)
      // becomes where it stands: round two's raptors stood all day "straying from the herd", asking the way to a home they could
      // never reach)
      if (gd < 0 && Math.abs(a.tx - a.homeX) + Math.abs(a.ty - a.homeY) < 20) { a.homeX = a.x; a.homeY = a.y; }
      if (gd < 3) { if (a.state === CROSS && a.way === 1) { a.tx = a.wx; a.ty = a.wy; a.way = 0; } else { if (a.state === CROSS) { a.state = IDLE; a.until = tick; } a.thinkAt = tick; } }
      break; }
    case TO_FOOD: {
      const d = goTo(sim, a, a.tx, a.ty, a.pace, dt);
      // (round two: -1 from goTo is "no way there from here", never "arrived": round one's hunters fed on carcasses they could not reach)
      // (and a carcass it has no way to reach is left alone for half a day, rather than sought again and again from where it stands)
      if (a.food !== null && d < 0 && a.food.meat !== undefined) { a.shunC = a.food; a.shunCT = tick + TPD / 2; a.thinkAt = tick; }
      if (a.food !== null && d >= 0) { if (a.food.meat !== undefined && d < a.reachD + 4) a.state = FEED; else if (a.food.n !== undefined && d < a.reachD + 3) raidNest(sim, a, a.food, dt); }
      // (round eleven: water it set out to fish and found no way to, it shuns for half a day)
      if (a.food === null && a.why === 1 && d < 0) { a.fishShun = sim.world.cellAt(a.tx, a.ty); a.fishShunT = tick + TPD / 2; a.fishGo = -1; }
      if (a.food === null && a.why === WHY_WADE && d < 0) { a.seaShun = a.seaSpot; a.seaShunT = tick + TPD / 2; a.seaSpot = -1; }   // (round thirteen: so too a wading spot)
      if (d < 3) a.thinkAt = tick;
      break;
    }
    case FOLLOW: { const m = a.target; if (m === null || !m.alive) { a.thinkAt = tick; break; } if (a.why === 32 && busyFighting(m)) { stop(a); a.thinkAt = tick; break; } const d = Math.hypot(m.x - a.x, m.y - a.y); if (d > 16) goTo(sim, a, m.x, m.y, d > 60 ? 1.7 : 1.15, dt); else { stop(a); a.thinkAt = tick; } break; }
    case COURT: {
      const m = a.target; if (m === null || !m.alive) { a.thinkAt = tick; break; }
      if (m.state === SHOW || m.state === BOUT) { stop(a); break; }   // (she waits while he is in a contest)
      { const g = goTo(sim, a, m.x, m.y, a.pace, dt); if (g < 0) { a.nwRef = m; a.nwUntil = tick + TPD / 8; a.thinkAt = tick; break; } if (g < a.reachD + m.reachD && !(sim.T.leaderFirst > 0 ? heldFrom(sim, m, a) : heldBack(sim.T, m))) mateWith(sim, a, m); }
      break;
    }
    case FLEE: {
      const t = a.threat; if (t === null || !t.alive) { a.state = IDLE; a.thinkAt = tick; stop(a); break; }
      // (round twenty-seven: a young fisher making for the water; one bitten in it by a hunter of the sea makes for the land)
      if (a.why === WHY_WADE_IN) { wading(sim, a, dt); break; }
      if (a.why === WHY_SEA_BIT && a.inW > 0) { const W0 = sim.world.wade(), p = W0.on(W0.out(a.m), a.x, a.y, 8); if (p !== null) { steer(sim, a, Math.atan2(p[1] - a.y, p[0] - a.x), FLAT, Math.hypot(p[0] - a.x, p[1] - a.y) + 0.5, dt); break; } }
      steer(sim, a, sim.T.fleeRound > 0 && sim.world.island && !a.flies ? fleeWay(sim, a, t, sim.T.fleeRound) : Math.atan2(a.y - t.y, a.x - t.x), FLAT, 1e9, dt);
      break;
    }
    case STALK: case CHASE: {
      const p = a.target; a.huntT = tick;
      if (p !== null && p.alive && p.sea === true && !(p.shore > 0)) { sim.tally[a.k].ends[END_AWAY]++; a.state = IDLE; a.target = null; a.thinkAt = tick; stop(a); break; }   // (round thirteen: a hatchling that made the sea is gone)
      if (p === null || !p.alive) { sim.tally[a.k].ends[p !== null && p.cause === CAUGHT ? END_KILL : END_BROKE]++; a.state = IDLE; a.thinkAt = tick; stop(a); break; }
      const dx = p.x - a.x, dy = p.y - a.y, d = Math.sqrt(dx * dx + dy * dy), reach = a.reachD + p.reachD * 0.5;
      // (round twenty-six, "A pack cuts one out of a herd": the driver goes round to the far side of the herd from its pack, wide of it, then runs at it;
      // the catchers hold back where they are (or come to within 120 m) until it does)
      if (a.role === ROLE_DRIVE && a.drPh === 1) {
        const ux = p.x - a.drX, uy = p.y - a.drY, ud = Math.hypot(ux, uy) || 1, fx = p.x + ux / ud * DRIVE_R, fy = p.y + uy / ud * DRIVE_R;
        if (p.state === FLEE) { a.drPh = 2; a.state = CHASE; a.until = Math.max(a.until, tick + ST(40)); if ((a.x - p.x) * ux + (a.y - p.y) * uy > 0) sim.tally[a.k].drives++; }   // (the herd ran: from it, once it is on the far side, a drive; before, it joins the chase)
        else if (Math.hypot(fx - a.x, fy - a.y) < 20 || tick - a.drT > DRIVE_MAX || d < reach + 4) { a.drPh = 2; a.state = CHASE; sim.tally[a.k].drives++; a.until = Math.max(a.until, tick + ST(40)); if (T.rouse > 0) rouse(sim, p, a); }
        else { const cur = Math.atan2(a.y - p.y, a.x - p.x); let dA = Math.atan2(uy, ux) - cur; while (dA > Math.PI) dA -= 2 * Math.PI; while (dA < -Math.PI) dA += 2 * Math.PI;
          const r = Math.max(DRIVE_R, Math.min(d, DRIVE_R * 1.5)), an = cur + (dA < 0 ? -1 : 1) * Math.min(Math.abs(dA), 0.6);
          steer(sim, a, Math.atan2(p.y + Math.sin(an) * r - a.y, p.x + Math.cos(an) * r - a.x), TROT, 1e9, dt); break; } }
      if (a.role === ROLE_CATCH && p.state !== FLEE && lurking(a)) {
        if (d > CATCH_HOLD) steer(sim, a, Math.atan2(dy, dx), WALK, d - CATCH_HOLD, dt); else { stop(a); face(sim, a, dx, dy, dt); } break; }
      if (d < reach + (a.v > p.v ? (a.v - p.v) * dt : 0)) {
        // (PACKS ATTACK FROM THE SIDES, round seven: a pack mate in front of armed prey that faces it does not strike into the horns: it circles back to the side)
        if (((T.packFlank > 0 && T.angles > 0) || giantHunt(sim, p)) && a.herdN > 0 && (guardOf(T, p.k) > 0 || p.state === FIGHT) && inFront(p, a)) { const sd = a.flank || ((a.id & 1) ? 1 : -1), ang = p.h + sd * Math.PI / 2; steer(sim, a, Math.atan2(p.y + Math.sin(ang) * (reach + 6) - a.y, p.x + Math.cos(ang) * (reach + 6) - a.x), p.state === FLEE ? FLAT : BRISK, 1e9, dt); a.state = CHASE; break; }
        // (round eight: a mother standing at its side and facing the hunter is in the way: it must go round her, in her reach)
        // (round eight, "Mothers size up the hunter": it may not slip round her: it deals with her, striking her when in reach)
        if (T.sizeUp > 0 && p.guardBy !== null && guarded(sim, a, p)) { const m = p.guardBy, mx = m.x - a.x, my = m.y - a.y, md = Math.hypot(mx, my); sim.tally[a.k].blocked++; a.state = CHASE;
          if (md < a.reachD + m.reachD * 0.5 + 1) { stop(a); if (face(sim, a, mx, my, dt) < 0.87) strike(sim, a, m); } else steer(sim, a, Math.atan2(my, mx), BRISK, md, dt); break; }
        if (T.standBy > 0 && p.guardBy !== null && guarded(sim, a, p)) { const m = p.guardBy, ux = p.x - m.x, uy = p.y - m.y, ud = Math.hypot(ux, uy) || 1, side = (a.id & 1) ? 1 : -1;
          steer(sim, a, Math.atan2(p.y + (ux * 0.3 + side * uy) / ud * (reach + 6) - a.y, p.x + (ux * 0.3 - side * uy) / ud * (reach + 6) - a.x), BRISK, 1e9, dt); a.state = CHASE; sim.tally[a.k].blocked++; break; }
        stop(a); a.state = CHASE; if (face(sim, a, dx, dy, dt) < 0.87) strike(sim, a, p); break; }
      if (p.inW > 0 && p.k === FISHER_K && T.youngWade > 0 && !a.flies && afterInWater(sim, a, p, dx, dy, d, reach, dt)) break;   // (round twenty-seven)
      if (a.state === STALK && (d < 30 + a.vtop * 4 || (p.threat === a && p.state === FLEE))) { a.state = CHASE; if (T.rouse > 0) rouse(sim, p, a); }
      // (the chase is given up when its breath is gone, the prey is away, or it has gone on too long)
      if (a.state === CHASE && (a.wind < 0.04 || d > MAXR * 0.8 || tick > a.until)) { sim.tally[a.k].ends[a.wind < 0.04 ? END_BREATH : END_AWAY]++; a.state = REST; a.why = a.wind < 0.04 ? 26 : 27; a.cool = tick + ST(14); a.target = null; a.thinkAt = tick + ST(6); stop(a); break; }
      // (PACKS ATTACK FROM THE SIDES, round seven: a pack mate called in circles to the prey's side before it closes)
      // (the one that began it comes on in plain sight; against prey that stands and faces it, it holds just out of reach while the others strike)
      const sides = T.packFlank > 0 || giantHunt(sim, p);   // (round four: a giant's takedown goes by the sides too)
      if (sides && a.flank === 0 && p.state === FIGHT && p.target === a && a.herdN > 0 && d < reach + 14) { turnTo(sim, a, Math.atan2(dy, dx)); stop(a); break; }
      if (sides && a.flank !== 0 && d > reach + 14) { const ang = p.h + a.flank * Math.PI / 2, r = Math.min(60, d * 0.7), fx = p.x + Math.cos(ang) * r - a.x, fy = p.y + Math.sin(ang) * r - a.y;
        if (Math.hypot(fx, fy) > 10) { if (a.why === 11) { a.why = WHY_FLANK; sim.tally[a.k].flanks++; } steer(sim, a, Math.atan2(fy, fx), a.state === CHASE ? FLAT : 1.2, 1e9, dt); break; } }
      // (round four, with "Easiest worth having": on the island, when the straight way to the one it is after is blocked (steep ground, a
      // lake), it takes the way round as any walk does; told there is no way, it gives the hunt up and leaves that one be for a while.
      // Round three's raptors stalked straight at prey across a steep band, walking in place 140 m off it for half a day)
      if (T.preyChoice > 0 && sim.world.island && !a.flies && d > reach + 8 && !clearWay(sim.world, a, p.x, p.y, d)) {
        if (goTo(sim, a, p.x, p.y, a.state === CHASE ? FLAT : 1.2, dt) < 0) { sim.tally[a.k].ends[END_AWAY]++; a.nwRef = p; a.nwUntil = tick + TPD / 8; a.nwHuntT = tick; a.nwHuntX = a.x; a.nwHuntY = a.y; a.state = IDLE; a.target = null; a.thinkAt = tick; stop(a); }
        break; }
      steer(sim, a, Math.atan2(dy + p.vy * STEP_S * 2, dx + p.vx * STEP_S * 2), a.state === CHASE ? FLAT : 1.2, 1e9, dt);
      break;
    }
    case FIGHT: {
      const p = a.target; if (p === null || !p.alive) { a.state = IDLE; a.thinkAt = tick; stop(a); break; }
      const dx = p.x - a.x, dy = p.y - a.y, d = Math.sqrt(dx * dx + dy * dy);
      // (round nine, "Tail weapons strike behind": a club-tail or a plate-back turns its tail, not its head, to what it fights)
      const tl = tailOf(T, a), fx = tl ? -dx : dx, fy = tl ? -dy : dy;
      // (it stands and faces the danger, striking when it comes in reach; for its young or a herd mate it charges)
      if (p.state === FLEE && p.threat === a) { stop(a); a.thinkAt = tick; }   // (it does not strike one that is running from it)
      // (round twenty-six, "A pack makes a show at a fed mid hunter": it goes up close, just out of its reach, faces it and stands tall; it does not strike)
      else if (a.why === WHY_PACK_SHOW) { const r = a.reachD + p.reachD + SHOW_GAP; if (d > r + 2) steer(sim, a, Math.atan2(dy, dx), BRISK, d - r, dt); else { stop(a); face(sim, a, fx, fy, dt); } }
      // (A SHOW FIRST: it faces it and stands tall; it strikes only once it is struck, or its young or herd are hunted, or the
      // other still comes on at it, in reach, when the show has run its time)
      else if (a.warnOf === p) { stop(a); face(sim, a, fx, fy, dt); if (provoked(sim, a, p) || (tick - a.warnT >= ST(WARN_STEPS) && d < a.reachD + p.reachD * 0.5 + 1 && comingAt(p, a, d))) { a.warnOf = null; sim.tally[a.k].warnStruck++; } }
      // (BLOWS BY ANGLE, round seven: it turns to face it as fast as its body can, and strikes only what is in front of it)
      // (round nine, watched: a tail swung behind reaches whatever is biting at that end, so a bigger hunter cannot stand just past
      // the club and bite it in safety)
      else if (d < (tl && p.reachD > a.reachD ? p.reachD + a.reachD * 0.5 : a.reachD + p.reachD * 0.5) + 1) { stop(a); if (face(sim, a, fx, fy, dt) < 0.87) { strike(sim, a, p); if (tl) sim.tally[a.k].tailBlows++; if (a.why === WHY_TURN_PACK) turnedOn(sim, a); } }
      else if ((a.why === 9 && d < 20 + 80 * a.g[G.defence]) || ((a.why === 21 || a.why === WHY_TURN_PACK) && d < 70)) steer(sim, a, Math.atan2(dy, dx), 1.6, d, dt); else { stop(a); face(sim, a, fx, fy, dt); }
      break;
    }
    case FEED: {
      stop(a); const c = a.food;
      if (c === null || c.meat < 1 || a.energy >= a.eMax * 0.985) { a.thinkAt = tick; a.state = IDLE; break; }
      mouthful(sim, a, c, dt);
      break;
    }
    case RIVAL: {
      const p = a.target; if (p === null || !p.alive) { a.thinkAt = tick; break; }
      if (T.rivalBlows > 0 && p.state === FLEE && p.threat === a) { a.thinkAt = tick; break; }   // (it is already giving way)
      // (round three: a rival it finds no way to (across a cliff, or among trees too thick for it) it leaves be for a few hours of the
      // day clock. Round two's holders asked again at once, and stood all day "driving off" a rival they could never reach)
      { const g = goTo(sim, a, p.x, p.y, a.pace, dt); if (g >= 0 && g < a.reachD + p.reachD) contest(sim, a, p); else if (g < 0) { a.nwRef = p; a.nwUntil = tick + TPD / 8; a.thinkAt = tick; } }
      break;
    }
    case SHOW: case BOUT: {
      const p = a.target;
      // (a contest ends if the other has gone, or if something else strikes it)
      if (p === null || !p.alive || (p.state !== SHOW && p.state !== BOUT) || p.target !== a || (a.hitBy !== null && a.hitBy.lin !== a.lin && tick - a.hitAt < ST(2))) { a.state = IDLE; a.target = null; a.thinkAt = tick; break; }
      const dx = p.x - a.x, dy = p.y - a.y, d = Math.sqrt(dx * dx + dy * dy);
      if (a.state === SHOW) { stop(a); turnTo(sim, a, Math.atan2(dy, dx)); if (a.cBy && tick >= a.until) endShow(sim, a, p); break; }
      if (d > a.reachD + p.reachD * 0.5 + 1) steer(sim, a, Math.atan2(dy, dx), 1.2, d, dt); else { stop(a); turnTo(sim, a, Math.atan2(dy, dx)); if (tick >= a.nextStrike) rivalBlow(sim, a, p); }
      if (a.alive && a.state === BOUT && a.cBy && tick >= a.until) { const pa = power(a), pp = power(p); if (pa >= pp) endContest(sim, a, p); else endContest(sim, p, a); }
      break;
    }
  }
  a.was = a.state;
  // (young at their mother's side are passed their share of what she has eaten: a quarter of it each fortieth of a day, DAY clock)
  if (a.momRef !== null && a.momRef.milk > 0 && a.energy < a.eMax) { const m = a.momRef; if (Math.abs(m.x - a.x) + Math.abs(m.y - a.y) < 60) { let t = m.milk * (1 - Math.pow(0.75, dt / OLD_DAY_STEP())); if (t > a.eMax - a.energy) t = a.eMax - a.energy; a.energy += t; m.milk -= t; sim.tally[a.k].yFood[bandOf(a.grow) * YSOURCES.length + SRC_MOTHER] += t;
    // (and with the food comes its water: meat from a hunter, plants from a plant eater)
    const wet = (m.eats & B_MEAT) !== 0 ? wetMeat : WET[0]; if (wet > 0 && a.water < 1) { a.water += t / a.restSec * a.wSec * wet; if (a.water > 1) a.water = 1; } } }
}
// (what it eats of c in so long: FEED above, and people.js of what hangs on a rack)
export function mouthful(sim, a, c, dt) {
  const T = sim.T;
  // (MOUTHFULS COUNT THE DAY'S MULTIPLE: real kg of meat a minute, each counted as the day clock runs faster; it stops when full)
  const room = (a.eMax - a.energy) / (T.meatValue * PLANT_KCAL * ANIMAL_FOOD) + 0.01;
  let kg = a.meatBite * dt / 60 * DAYX * a.eatK; if (kg > room) kg = room; if (kg > c.meat) kg = c.meat; c.meat -= kg;
  const e = c.by === a.lin && a.eff[6] > a.eff[5] ? a.eff[6] : a.eff[5];
  gain(sim, a, kg * T.meatValue * PLANT_KCAL * e * ANIMAL_FOOD, wetMeat, c.by === a.lin ? SRC_KILLS : SRC_CARCASS); feedAt(sim, a, c, dt); c.open = true;
  if (a.trip !== null) a.tripFood += kg * T.meatValue * PLANT_KCAL * e * ANIMAL_FOOD;
  if (T.killRatio > 0) driveFromKill(sim, a, c);
  if (c.by === a.lin) sim.tally[a.k].meatOwn += kg * T.meatValue * PLANT_KCAL * e * ANIMAL_FOOD; else sim.tally[a.k].meatCarrion += kg * T.meatValue * PLANT_KCAL * e * ANIMAL_FOOD;
  sim.tally[a.k].meatKg += kg; if (c.by !== a.lin) sim.tally[a.k].carrionKg += kg; sim.tally[c.k].meatEatenKg += kg;   // (round eight: kg of meat eaten, and of this kind's bodies)
}
// ROUND TWENTY-SEVEN, IT SEES THE EDGE COMING (`fleeRound`). Followed step by step on main (flee27.mjs): of the sharp swings of fleeing animals (over 60
// degrees in one step) 99 in 100 were at ground it cannot walk: a cliff, a lake, the sea. It ran straight away from the hunter, whatever lay that way, and at the
// edge turned aside by trying its left first from wherever its body faced, each half second afresh: it ran to and fro, or round and round, on one spot while the
// hunter came. Now it looks where it is running: as far as it runs in FL_SECS seconds (times the number). While the way straight from the hunter is open it takes it; when
// it is not, it takes the way that is most open, most away from the hunter and nearest to the way it was already running, and turns aside to that side
const FL_SECS = 6, FL_WAYS = 24;
function openFor(w, a, h, most) { const c = Math.cos(h), s = Math.sin(h), F = fenceFor(w, a); if (F !== null) most = Math.min(most, F.ahead(a.x, a.y, h, most)); for (let d = 0.5; d <= most; d += 1) if (!w.canWalk(a.x + c * d, a.y + s * d, a)) return d - 0.5; return most; }
function fleeWay(sim, a, t, n) {
  const w = sim.world, away = Math.atan2(a.y - t.y, a.x - t.x), look = Math.max(6, Math.min(80, a.vtop * a.slow * FL_SECS)) * Math.min(1, n), tick = sim.tick;
  if (openFor(w, a, away, look) >= look && !(tick - a.flT < secs(4) && Math.cos(a.flH - away) < 0.5 && openFor(w, a, a.flH, look) > 4)) return away;
  const kept = tick - a.flT < secs(8); let best = away, bv = -1e9;
  for (let k = 0; k < FL_WAYS; k++) { const h = away + k * 2 * Math.PI / FL_WAYS, f = openFor(w, a, h, look); if (f < 2) continue;
    const v = f / look + 0.8 * Math.cos(h - away) + (kept ? 0.5 * Math.cos(h - a.flH) : 0); if (v > bv) { bv = v; best = h; } }
  a.flH = best; a.flT = tick; return best;
}
// ROUND TWENTY-SEVEN, YOUNG FISHERS AND THE WATER, the game's maker's pick: "A young fisher keeps near the water and wades in when hunted; hunters do
// not follow it into deep water". Followed on main (young27.mjs, 50 years an island): fishers died most (6 to 9 of a hundred fisher-days) from hatching to eight tenths grown, nearly all
// killed by land hunters, mid hunters above all, and half as often after that. So "young" is in full up to YF_FULL grown and fades
// smoothly to nothing at grown. How deep a hunter follows goes by its own hip (wade.js: a tyrant about 1.1 m, a mid hunter 0.7, a raptor 0.25). The water
// is no safe place in itself: a hunter follows and strikes in the shallows, the sea's own hunters take young ones there (sea.js), and hunger brings it out.
const YF_FULL = 0.75, YF_DEEP = 0.75, YF_NEAR = 60, YF_FAR = 200, IN_STAY = secs(60), IN_TRY = secs(8), IN_OWN = 1.5, IN_HUNT = 0.8, IN_FAR = 400;
// (how deep a land hunter follows: a share of its own hip height, about to its knees, so a tyrant follows deeper than a raptor)
const KNEE = 0.3;
const hipM = (a) => { const sp = SPECIES[a.k], h = hipOf(sp.real); return h > 0 ? h * a.len / realLen(sp.real) : a.ht * 0.7; };
export const followDepth = (a) => KNEE * hipM(a);
export const youngOf = (a) => 1 - smooth01((a.grow - YF_FULL) / (1 - YF_FULL));
const outOfDepth = (w, a, b) => { const d = w.wade().depth(b.x, b.y); return d > followDepth(a) && !a.flies; };
// (does `a` come to every place on its way to the water before its hunter `t` can? Looked at close by, then farther on, to the water `f` metres off: a way
// that leads past the hunter is no way out. One already running (`on`) looks only close ahead, and turns off only when it is plainly cut off)
const IN_AT = [6, 12, 20, 32, 50, 75, 110];
function firstThere(W0, M, a, t, f, on) {
  const va = a.vtop * a.slow, vt = t.vtop * t.slow;   // (the farther on, the looser: it cannot know what the hunter will do, and running on over dry land is caught as well)
  const ok = (r) => { const p = W0.on(M, a.x, a.y, r); return p === null || r / va <= Math.max(0, Math.hypot(p[0] - t.x, p[1] - t.y) - t.reachD) / vt * (1.1 + Math.min(0.5, r / 100) + (on ? 0.5 : 0)); };
  for (const r of IN_AT) { if (r >= f || (on && r > 20)) break; if (!ok(r)) return false; }
  return on || ok(f);
}
// (hunted: is there water it can reach before the hunter does? Then it runs for it (state FLEE, its own way: wading). `n` the number "Hunted, a young fisher wades
// in": it goes for water up to IN_FAR metres off, times the number and how young it is)
function wadeIn(sim, a, t, td, n) {
  const w = sim.world, W0 = w.wade(), M = W0.inTo(followDepth(t), a.m), f = W0.at(M, a.x, a.y), tick = sim.tick, wet = W0.depth(a.x, a.y) > 0, yk = youngOf(a);
  if ((yk <= 0 && !(a.inW > 0 && wet)) || tick < a.inNo) return false;
  const after = (t.target === a && (t.state === STALK || t.state === CHASE || t.state === FIGHT)) || (a.inW > 0 && wet) || (td < 45 && (a.momRef === null || !a.momRef.alive));   // (one with its mother keeps by her until it is the one hunted)
  if (!after) return false;
  if (f <= 0) { a.inWT = tick; a.inW = SWIM; a.state = IDLE; a.threat = t; a.why = WHY_IN_WATER; stop(a); a.thinkAt = tick + ST(2); return true; }
  if (!wet) { const on = a.why === WHY_WADE_IN && a.inW > 0; if (!on && f > IN_FAR * n * yk) return false;
    if (!firstThere(W0, M, a, t, f, on)) { if (on) a.inNo = tick + secs(6); return false; }   // (cut off: it runs as any other, and looks for the water again)
    if (!on) sim.tally[a.k].wadedIn++; }
  if (a.why !== WHY_WADE_IN) { a.inF = 1e9; a.inFT = tick; }
  a.inWT = tick; a.inW = SWIM; a.state = FLEE; a.threat = t; a.why = WHY_WADE_IN; a.thinkAt = tick + ST(2); a.memDx = t.x; a.memDy = t.y; a.memDt = tick; return true;
}
function wading(sim, a, dt) {
  const W0 = sim.world.wade(), M = W0.inTo(followDepth(a.threat), a.m), far = W0.at(M, a.x, a.y);
  let p = null; if (far > 0) for (const r of [12, 6, 2]) { p = W0.on(M, a.x, a.y, r); if (p === null || r === 2 || clearWay(sim.world, a, p[0], p[1], Math.hypot(p[0] - a.x, p[1] - a.y))) break; }   // (a straight way, not across a corner)
  if (W0.depth(a.x, a.y) <= 0) { a.inX = a.x; a.inY = a.y; }
  if (far < a.inF - 1) { a.inF = far; a.inFT = sim.tick; } else if (sim.tick - a.inFT > IN_TRY) { a.inNo = sim.tick + TPD / 8; p = null; }   // (it cannot get in here: it runs as any other)
  if (p === null) { stop(a); a.thinkAt = sim.tick; return; }
  steer(sim, a, Math.atan2(p[1] - a.y, p[0] - a.x), FLAT, Math.hypot(p[0] - a.x, p[1] - a.y) + 0.5, dt);
}
// (a land hunter after a young fisher that has gone into the water: it follows as deep as it goes, striking if it can reach, and stops there and gives it up.
// True when it has seen to this step)
function afterInWater(sim, a, p, dx, dy, d, reach, dt) {
  const w = sim.world, W0 = w.wade(), tick = sim.tick, most = followDepth(a), here = W0.depth(a.x, a.y);
  if (W0.depth(p.x, p.y) <= 0 && here <= 0) return false;
  const giveUp = () => { sim.tally[a.k].tooDeep++; sim.tally[a.k].ends[END_AWAY]++; a.state = IDLE; a.why = WHY_TOO_DEEP; a.nwRef = p; a.nwUntil = tick + TPD / 8; a.target = null; a.cool = tick + ST(6); a.thinkAt = tick + ST(4); turnTo(sim, a, Math.atan2(dy, dx)); stop(a); return true; };
  if (here <= 0 && !clearWay(w, a, p.inX, p.inY, Math.hypot(p.inX - a.x, p.inY - a.y))) { if (goTo(sim, a, p.inX, p.inY, a.state === CHASE ? FLAT : 1.2, dt) < 0) return giveUp(); return true; }
  a.inW = Math.max(0.05, most); const ux = dx / (d || 1), uy = dy / (d || 1);
  for (let k = 2; k <= 4; k += 2) if (W0.depth(a.x + ux * k, a.y + uy * k) > most) return giveUp();
  const x0 = a.x, y0 = a.y; steer(sim, a, Math.atan2(dy, dx), a.state === CHASE ? FLAT : 1.2, Math.max(0.5, d - reach * 0.8), dt);
  if (Math.hypot(a.x - x0, a.y - y0) < 0.05 && ++a.stuckN >= 4) { a.stuckN = 0; return giveUp(); }
  return true;
}
// (round two, "Raptors dodge": the chance a blow from a big plant eater `a` misses `b`: only when `b` is a hunter going for `a`
// (stalking, chasing or fighting it) or backing off from it after a blow, weighs under a quarter of it, and is quicker on its feet; all of "Raptors dodge" once it is
// twice as fast. A hunter's bite is not dodged: a pack taking down a tyrant is as before)
// (round four: the same chance as the hunter weighs it before it sets out, whatever it is doing now)
const dodgeP = (T, b, a) => T.dodge > 0 && (a.eats & B_MEAT) === 0 && b.m < a.m * 0.25 && b.vtop > a.vtop ? T.dodge * Math.min(1, b.vtop / a.vtop - 1) : 0;
// (round four: a pack's takedown of a lone giant plant eater ("Easiest worth having"): they go in by its sides, and their blows count by where they land)
const giantHunt = (sim, p) => sim.T.preyChoice > 0 && p.tdUntil > sim.tick && (p.eats & B_MEAT) === 0;
export const dodgeOf = (T, b, a) => T.dodge > 0 && (a.eats & B_MEAT) === 0 && ((b.target === a && (b.state === STALK || b.state === CHASE || b.state === FIGHT)) || (b.state === FLEE && b.threat === a && (b.eats & B_MEAT) !== 0)) && b.m < a.m * 0.25 && b.vtop > a.vtop ? T.dodge * Math.min(1, b.vtop / a.vtop - 1) : 0;
// (filled in by health.js: what sharing water and carcasses passes on)
let drinkAt = () => {}, feedAt = () => {}, onBlow = () => {}, dailyHealth = () => {}, lifeHealth = () => {};
export function hookHealth(h) { drinkAt = h.drinkAt; feedAt = h.feedAt; onBlow = h.onBlow; dailyHealth = h.daily; lifeHealth = h.lifeDay; }

// ---- a blow: force against toughness; health.js decides what injury it leaves ----
function strike(sim, a, b) {
  const T = sim.T, tick = sim.tick;
  if (tick < a.nextStrike) return;
  if (sim.world.fence !== null && sim.world.fence.STOPS.blows && fenceFor(sim.world, a) !== null && fenceFor(sim.world, b) !== null && sim.world.fence.crosses(a.x, a.y, b.x, b.y)) return;   // (a built fence between them)
  a.nextStrike = tick + secs(T.strikeEvery);
  // (round two, DODGING: a small quick attacker watching a big slow animal it is going for steps out of its charge and its horn
  // sweep: the blow misses)
  const dg = dodgeOf(T, b, a); if (dg > 0 && sim.rng.next() < dg) { sim.tally[b.k].dodged++; if (b.state !== FIGHT && b.state !== FLEE) b.thinkAt = tick; wake(sim, b); return; }
  let dmg = T.wound * a.strike / b.tough * (0.6 + 0.8 * sim.rng.next());
  // (round eight, THE DOME AS THE GAME'S MAKER MEASURED IT: a grown dome-head stops "The dome stops" of a blow that lands within the
  // front arc, whatever "Blows by angle" says; its toughness already holds its all-round armour)
  // (the real-time lab: the same for the guarded front of any kind that has one, the three-horn's frill, by the armour rule)
  if (b.frontK !== 1) { let th = Math.atan2(a.y - b.y, a.x - b.x) - b.h; while (th > Math.PI) th -= 2 * Math.PI; while (th < -Math.PI) th += 2 * Math.PI; if ((th < 0 ? -th : th) < b.frontArc * Math.PI / 360) { dmg *= b.frontK; sim.tally[a.k].frontBlows++; } }
  // (BLOWS BY ANGLE, round seven: on a guarded front a blow is cut by the guard; from the side it does more, from behind a little more)
  // (round four: and always for a pack's takedown of a lone giant plant eater, "Easiest worth having")
  const ang = T.angles > 0 ? T.angles : giantHunt(sim, b) && a.target === b && (a.state === STALK || a.state === CHASE) ? 1 : 0;
  if (ang > 0) { let th = Math.atan2(a.y - b.y, a.x - b.x) - b.h; while (th > Math.PI) th -= 2 * Math.PI; while (th < -Math.PI) th += 2 * Math.PI; const ad = th < 0 ? -th : th, gd = (guardOf(sim.T, b.k)) * Math.min(1, b.grow * 1.5), Y = sim.tally[a.k];
    if (ad < 0.87) { dmg *= 1 - ang * gd; if (gd > 0) Y.frontBlows++; } else if (ad < 2.27) { dmg *= 1 + (T.sideBlow - 1) * ang; Y.sideBlows++; } else { dmg *= 1 + ang; Y.sideBlows++; } }
  // (the run log: a WALK-BY blow is one where neither was hunting: the striker was not after it, it was not on a hunt itself,
  // and neither had been on a hunt in the last half day's hour or so (a parent fighting off a hunter after its young, and the
  // hunter fighting back, is part of a hunt, not a walk-by))
  b.hitWalk = !((a.state === STALK || a.state === CHASE) && a.target === b) && b.state !== STALK && b.state !== CHASE && tick - a.huntT > DS(20) && tick - b.huntT > DS(20) ? 1 : 0; b.hitDo = b.state;
  // (round twelve, THE FIGHT RECORD (watching only, no dice; kept only when a rig asks for it with sim.fightLog): a blow that opens a
  // new exchange between two animals (none between them for a minute) notes who struck first, what each was doing, how fed and how
  // strong each was, and how many other bodies lay near; die() writes it out for a grown animal killed in a fight)
  if (sim.fightLog) { const fresh = !(a.fwWith === b && tick - a.fwT < secs(60)) && !(b.fwWith === a && tick - b.fwT < secs(60));
    if (fresh) { const f = fightNote(sim, a, b); a.fw = f; b.fw = f; a.fwWith = b; b.fwWith = a; } a.fwT = tick; b.fwT = tick; }
  b.health -= dmg; b.hitBy = a; b.hitAt = tick;
  if (a.why === WHY_TURN_PACK && b.k === RAPTOR_K) sim.tally[b.k].showStruck++;   // (round twenty-six: a show that failed)
  onBlow(sim, a, b, dmg);
  { const after = (a.state === STALK || a.state === CHASE) && a.target === b ? 1 : 0; tell(sim, b, EV.STRUCK, a.k, after, a.id); tell(sim, a, EV.HIT, b.k, after, b.id); }
  if (b.health <= 0) {
    const hunted = a.state === CHASE || a.state === STALK;
    const c = die(sim, b, hunted ? CAUGHT : FOUGHT);
    if (b.alive) { b.state = FLEE; b.threat = a; b.thinkAt = tick + ST(10); wake(sim, b); a.target = null; a.thinkAt = tick; if (hunted) { a.state = REST; a.cool = tick + ST(14); sim.tally[a.k].ends[END_AWAY]++; } return; }   // (spared: it gets away, and the hunt is over)
    if (hunted && a.role !== 0) sim.tally[a.k].driveKills++;   // (round twenty-six)
    a.kills++; a.target = null; tell(sim, a, EV.KILL, b.k, (b.grow < 1 ? 1 : 0) | (sim.light < 0.3 ? 2 : 0), b.id);
    if (hunted && b.tdUntil > tick) { sim.tally[a.k].tdKills++; if ((b.eats & B_MEAT) === 0) sim.tally[a.k].bigKills++; sim.note('A pack of ' + sim.lines[a.lin].name + 's took down ' + (b.grow < 1 ? 'a young ' : 'a ') + sim.lines[b.lin].name); }
    if (hunted) { const Y = sim.tally[a.k]; Y.ends[END_KILL]++; if (a.huntAmb) Y.ambushKills++; if (sim.light < 0.3) Y.killsNight++; Y.killsBy[b.k * 3 + (b.grow < 1 ? 0 : sim.tick - b.born > 0.75 * b.lifeSteps ? 2 : 1)]++; a.likes = b.lin; a.state = FEED; a.food = c; if (c !== null) c.by = a.lin; sim.lines[a.lin].kills++; sim.lines[a.lin].killKg += b.m; a.why = 10; a.thinkAt = tick + ST(3); if (b.m > 300 || sim.rng.next() < 0.04) sim.note(sim.lines[a.lin].name + ' brought down ' + (b.grow < 1 ? 'a young ' : 'a ') + sim.lines[b.lin].name); }
    else { a.thinkAt = tick; if (b.m > 300) sim.note(sim.lines[a.lin].name + ' killed an attacking ' + sim.lines[b.lin].name); }
    return;
  }
  if (sim.hurtLog !== undefined) sim.hurtLog.push(b.x, b.y, b.k, b.m, b.id);   // (DINO SOUND 3: struck and lived, for the Dino Lab's hurt cry: kept only when the engine asks, read by nothing here)
  // the one struck reacts at once; a hunter hurt by its prey learns, and may think better of it
  if (b.state !== FIGHT && b.state !== FLEE) b.thinkAt = tick;
  wake(sim, b);   // (a blow wakes it: it steps at the next half-second)
  if (sim.T.rouse > 0 && b.lin !== a.lin) rouse(sim, b, a);
  if (b.target === a && (b.state === CHASE || b.state === STALK)) {
    b.shyOf = a.lin; b.shyUntil = tick + TPY * (0.15 + 2 * b.g[G.intelligence] * (0.5 + b.g[G.memory]));
    if (b.health < 0.6 || sim.rng.next() > b.g[G.boldness] * 0.7) { b.state = FLEE; b.threat = a; b.target = null; b.cool = tick + ST(40); b.why = 20; b.thinkAt = tick + ST(12); sim.tally[b.k].ends[END_DRIVEN]++; }
  }
}
// (round thirteen, the game's maker: "The mosasaur may take a land animal standing or swimming in the sea ...": a land animal in the shallows
// bitten by a sea hunter (sea.js biteLand), by the land's rules for a blow: the harm, what injury it leaves, death and "Fewer means less
// death". Still alive, it runs out of the water (think). Killed, its body is the sea's: it is taken off the land's list and returned)
export function struckFromSea(sim, a, b, dmg) {
  const tick = sim.tick;
  b.health -= dmg; b.hitBy = a; b.hitAt = tick; b.hitWalk = 0; b.hitDo = b.state;
  onBlow(sim, a, b, dmg);
  tell(sim, b, EV.SEA_BIT, a.k, 1, a.id); tell(sim, a, EV.HIT, b.k, 1, b.id);
  b.seaFleeT = tick + secs(30); b.seaThreat = a; b.seaSpot = -1;
  if (b.health <= 0) { const c = die(sim, b, CAUGHT); if (!b.alive) { if (c !== null) { const i = sim.carcasses.lastIndexOf(c); if (i >= 0) sim.carcasses.splice(i, 1); } return c; } }
  b.thinkAt = tick; wake(sim, b);
  return null;
}
// (round twelve: the fight record's note of one side; `bodies`: other bodies with a tenth of their meat or more within 400 m of the first striker)
const sideNote = (x) => ({ k: x.k, id: x.id, kg: Math.round(x.m), grown: x.grow >= 1 ? 1 : 0, sex: x.sex, st: x.state, why: x.why, tgt: x.target !== null ? x.target.k : -1, tgtKg: x.target !== null ? Math.round(x.target.m) : 0,
  body: x.food !== null && x.food.kg0 !== undefined ? x.food.k : -1, e: Math.round(x.energy / x.eMax * 100) / 100, hp: Math.round(x.health * 100) / 100, strike: x.strike, tough: x.tough, herd: x.herdN });
function fightNote(sim, a, b) {
  let bodies = 0; const at = a.food !== null && a.food.kg0 !== undefined ? a.food : b.food !== null && b.food.kg0 !== undefined ? b.food : null;
  for (const c of sim.carcasses) if (c !== at && c.meat > 0.1 * c.kg0 && Math.abs(c.x - a.x) + Math.abs(c.y - a.y) < 400) bodies++;
  return { t: sim.tick, first: sideNote(a), other: sideNote(b), bodies };
}
// MALES CONTEST BY STRENGTH. The game's maker: "It seems like it would be about strength, like how animals battle it out
// for females in nature." Two males of a kind over a ground and its females, or over a female going to one of them:
// first they size each other up, face to face, for a short while; the weaker gives way when the difference is plain
// (by his Caution and Boldness), and most contests end there. If neither gives way they fight: blows from the weapons
// their kind carries, real injuries, sometimes a death; each may give up as the blows tell. The loser is driven off.
const SHOW_STEPS = 6, BOUT_STEPS = 16;   // (old steps of SEEN action: about 10 seconds of sizing up, 26 of a bout)
// (what a male brings to a contest: size, strength and weapons (his blow), his health, and how well fed he is)
export const power = (a) => a.strike * a.health * (0.5 + 0.5 * a.energy / a.eMax);
// (how far short of the other he will stand against before giving way)
export const gapOf = (sim, a) => Math.max(0.02, sim.T.showGap * (0.5 + a.g[G.boldness] - 0.5 * a.g[G.caution]));
function contest(sim, a, b) {
  if (sim.T.rivalBlows > 0) { startShow(sim, a, b); return; }
  oldContest(sim, a, b);
}
function startShow(sim, a, b) {
  const tick = sim.tick, Y = sim.tally[a.k];
  Y.contests++; a.contestAt = b.contestAt = tick;
  for (const [p, q] of [[a, b], [b, a]]) { p.state = SHOW; p.target = q; p.until = tick + ST(SHOW_STEPS); p.thinkAt = tick + ST(SHOW_STEPS + BOUT_STEPS + 4); p.food = null; p.threat = null; stop(p); turnTo(sim, p, Math.atan2(q.y - p.y, q.x - p.x)); }
  wake(sim, b);
  a.cBy = 1; b.cBy = 0; a.cWhy = a.why === 36 ? 1 : 0; a.why = b.why = 34;
}
function endShow(sim, a, b) {
  const pa = power(a), pb = power(b), s = pa >= pb ? a : b, w = s === a ? b : a, Y = sim.tally[a.k];
  // (round three, the action counted: over a female or over ground, settled at the show or come to blows)
  const overMate = (a.cBy ? a.cWhy : b.cWhy) === 1;
  if (Math.min(pa, pb) < Math.max(pa, pb) * (1 - gapOf(sim, w))) { Y.contestsShown++; if (overMate) Y.mateShow++; else Y.groundShow++; endContest(sim, s, w); return; }
  Y.contestsFought++; if (overMate) Y.mateBlows++; else Y.groundBlows++;
  for (const p of [a, b]) { p.state = BOUT; p.until = sim.tick + ST(BOUT_STEPS); p.why = 35; p.nextStrike = sim.tick + (p === a ? 0 : secs(1)); }
}
function rivalBlow(sim, a, b) {
  const T = sim.T, tick = sim.tick;
  a.nextStrike = tick + secs(T.strikeEvery);
  const dmg = T.wound * a.strike / b.tough * (0.6 + 0.8 * sim.rng.next()) * T.rivalBlows;
  b.health -= dmg; b.contestAt = a.contestAt = tick;
  onBlow(sim, a, b, dmg, true);
  if (b.health <= 0) { die(sim, b, FOUGHT); a.state = IDLE; a.target = null; a.cBy = 0; a.thinkAt = tick + ST(2); return; }
  // (each blow that tells may make him give up)
  if (power(b) < power(a) * (1 - gapOf(sim, b))) endContest(sim, a, b);
}
// (round three: the males it has just settled with, each with the tick until which it lets that one be; a few at most)
function letGo(a, b, until) { const L = a.letGo; for (let i = 0; i < L.length; i += 2) if (L[i] === b) { L[i + 1] = until; return; } L.push(b, until); if (L.length > 12) L.splice(0, 2); }
const lettingGo = (a, b, tick) => { const L = a.letGo; for (let i = 0; i < L.length; i += 2) if (L[i] === b) return tick < L[i + 1]; return false; };
function endContest(sim, win, lose) {
  { const fought = win.state === BOUT || lose.state === BOUT ? 1 : 0; tell(sim, win, EV.CONTEST_WON, fought, 0, lose.id); tell(sim, lose, EV.CONTEST_LOST, fought, 0, win.id); }
  const exile = !(win.cBy ? win.cWhy : lose.cWhy);   // (over a ground the loser must leave it; over a female he only runs off)
  win.cBy = lose.cBy = 0;
  // (round three: a male that has just given way is left be while he goes, for "A loser is let go" of a day: round two's holders
  // challenged the same beaten male again within the minute, as he crossed the ground on his way out, a hundred times a day)
  // (and the beaten one, holding ground of his own beside the winner's, does not turn round and challenge him on it either)
  if (sim.T.letGo > 0) { const until = sim.tick + Math.round(sim.T.letGo * TPD); letGo(win, lose, until); letGo(lose, win, until); }
  if (exile) driveOff(sim, win, lose); else { lose.state = FLEE; lose.threat = win; lose.target = null; lose.why = 20; lose.thinkAt = sim.tick + ST(14); }
  win.state = IDLE; win.target = null; win.thinkAt = sim.tick + ST(2); wake(sim, win); wake(sim, lose);
}
// (the old rule: one shove over ground, and the stronger, bolder, healthier usually wins; the loser is driven off)
function oldContest(sim, a, b) {
  const rng = sim.rng, tick = sim.tick;
  const pa = a.strike * (0.5 + a.g[G.boldness]) * a.health * (0.7 + 0.6 * rng.next()), pb = b.strike * (0.5 + b.g[G.boldness]) * b.health * (0.7 + 0.6 * rng.next());
  const win = pa >= pb ? a : b, lose = pa >= pb ? b : a;
  a.energy -= a.restSec * 8 * OLD_DAY_STEP(); b.energy -= b.restSec * 8 * OLD_DAY_STEP();
  { const Y = sim.tally[a.k]; Y.contests++; Y.contestsFought++; } a.contestAt = b.contestAt = tick;
  onBlow(sim, win, lose, 0.03, true);
  driveOff(sim, win, lose);
  win.state = IDLE; win.target = null; win.thinkAt = tick + ST(2); wake(sim, win); wake(sim, lose);
}
// (the loser of a contest runs, and makes its home elsewhere: off the winner's ground if it holds one, else a good way
// off; a holder that loses to a male with no ground of his own loses his ground to him, and his females with it)
export function driveOff(sim, win, lose) {
  const w = sim.world, tick = sim.tick;
  if (lose.ground !== null && win.ground === null && win.sex === 0 && win.grow >= 1) { tell(sim, lose, EV.LOST_GROUND, 0, 0, win.id); tell(sim, win, EV.GROUND); const gd = lose.ground; lose.ground = null; lose.landless = true; gd.male = win; gd.since = tick; win.ground = gd; win.landless = false; win.homeX = gd.x; win.homeY = gd.y;
    // (round twenty-one: a male that had been taken into a pack and now wins a ground leads it; he is no longer a pack male of the pack that took him in)
    if (sim.T.maleJoin > 0 && win.joinG !== null && win.joinG === win.grp) { win.grp = null; win.joinG = null; } }
  lose.state = FLEE; lose.threat = win; lose.target = null; lose.why = 20; lose.thinkAt = tick + ST(14);
  if (sim.T.raptorJoin > 0 && win.ground !== null) { lose.noJoinG = win.ground; lose.noJoinT = tick; }   // (round twenty: it does not seek company in that ground for a while)
  const gd = win.ground, cx = gd !== null ? gd.x : win.homeX, cy = gd !== null ? gd.y : win.homeY, far = gd !== null ? gd.r + 120 : 260;
  const dx = lose.x - cx, dy = lose.y - cy, d = Math.hypot(dx, dy) || 1;
  lose.homeX = Math.max(10, Math.min(w.width - 10, (gd !== null ? cx : lose.x) + dx / d * far)); lose.homeY = Math.max(10, Math.min(w.height - 10, (gd !== null ? cy : lose.y) + dy / d * far));
  // (round three: never a new home on ground it cannot walk to)
  if (w.island && !lose.flies && (!w.canWalk(lose.homeX, lose.homeY, lose) || w.stretchAt(lose.homeX, lose.homeY, lose.m) !== w.stretchAt(lose.x, lose.y, lose.m))) { lose.homeX = lose.x; lose.homeY = lose.y; }
}

// ---------------------------------------------------------------- mating, nests, young ----
export function mateWith(sim, a, m) {
  const T = sim.T, tick = sim.tick;
  // (round seven: where it happened, for the story: on the way to its breeding ground (1), at the ground (2), or anywhere (0))
  let where = 0; if (T.breedGrounds > 0 && sim.breeding.length) { const bg = groundOf(sim, a); if (bg !== null) where = Math.hypot(bg.x - a.x, bg.y - a.y) <= GROUND_R ? 2 : T.groundsWay > 0 && (tick - a.bgT < TPD || tick - m.bgT < TPD) ? 1 : 0; }
  if (where === 1) sim.tally[a.k].matingsOnWay++;
  if (a.form !== m.form) sim.tally[a.k].crossMatings++;   // (round fourteen: two species of a kind; with "Species keep to their own" on, never)
  a.matedBy = m.id; a.matedS = seasonNo(sim);   // (round twenty-three: whom she mated with, and in which season)
  a.gravid = tick + Math.round(T.gravidYears * TPY); a.mate = m; a.lastBred = tick; a.state = IDLE; a.target = null; a.thinkAt = tick + ST(2); tell(sim, a, EV.MATED, where, 0, m.id); tell(sim, m, EV.MATED, where, 0, a.id);
  // (she settles in the ground of the male she mated with, if he holds one: her nest will be in it, beside his other females')
  if (m.ground !== null) { const was = a.grp; a.grp = m.ground; a.homeX = m.ground.x; a.homeY = m.ground.y;
    if (T.femaleLead > 0) { if (was !== null && was !== m.ground && was.lead === a) packLead(sim, was); packLead(sim, m.ground); } }   // (round twenty-four: who leads each pack now)
  { const Y = sim.tally[a.k]; Y.matings++; if (a.readyAt >= 0) Y.waited += (tick - a.readyAt) / TPD; a.readyAt = -1;
    if (T.breedGrounds > 0 && sim.breeding.length) { const bg = groundOf(sim, a); if (bg !== null && Math.hypot(bg.x - a.x, bg.y - a.y) <= GROUND_R) Y.matingsAtGround++; } }
  m.energy -= m.eMax * 0.02;
  if (sim.roomNow) { const i = roomIx(sim, a); sim.roomNow[i] = Math.max(0, sim.roomNow[i] - 1); }   // (round three: her nest's place kept, so two females do not mate for one place)
}
// (round three: a kind's numbers against its maximum, for "Many means fewer eggs" and the game's maker's "no mating if the
// population is at maximum": every one of it alive (not the old, with "The old make room") and the eggs in its nests, and of
// those how many are female and male (an egg whose sex is not chosen yet counts half each). `most`: its maximum, its family
// times one and a half at "Many means fewer eggs" 2)
// (round fifteen, "A room for each species" (the game's maker: "A full room for each species: each can grow to its kind's usual
// number"): with it and "Species keep to their own" on, `f` is a species of the kind (species.js forms) and only that species is
// counted, against the kind's usual number. A kind of one species: every animal is its species 0, so the count is the kind's, as before.
// Everything else (food, the cost table, hunting and fleeing, company, the balancing hands' "few") stays by kind)
export const spRoom = (T) => T.speciesRoom > 0 && T.ownSpecies > 0;
// (where an animal's room is kept in `sim.roomNow`: its kind's place, or with a room for each species its species' place (4 to a kind))
export const roomIx = (sim, a) => sim.roomW === 4 ? a.k * 4 + ((a.form | 0) & 3) : a.k;
export function crowdOf(sim, k, f = -1) {
  const T = sim.T, tk = sim.tick; let cnt = 0, cF = 0, cM = 0;
  for (const b of sim.animals) if (b.k === k && b.alive && !(b.tm !== null && (b.tm.egg || (b.tm.mum !== null && b.tm.mum.N !== undefined))) /* (hatched with a person, eggs.js, or set down by a hunter's nest, parents.js: it does not count) */ && (f < 0 || b.form === f) && !(T.crowdOld > 0 && b.grow >= 1 && tk - b.born > 0.75 * b.lifeSteps)) { cnt++; if (b.sex) cF++; else cM++; }
  for (const q of sim.nests) if (q.alive && q.k === k && (f < 0 || (q.form | 0) === f)) { cnt += q.n; if (q.sexes) { for (let i = 0; i < q.n; i++) if (q.sexes[i]) cF++; else cM++; } else { cF += q.n / 2; cM += q.n / 2; } }
  return { cnt, cF, cM, most: mostOf(sim, k, f) };
}
// (round fifteen: the usual number a species is held near: its kind's, times "A species' share of the kind's number" for a kind of
// several species with a room for each; a kind's own count (f -1) or a kind of one species, its kind's number as before)
// (round sixteen, "Each species lives by its own weight and speed": and times its own family against its kind's by the family rule, so a
// lighter species is held near a few more (a Coelophysis family of 11 to a Deinonychus 9), a heavier near fewer)
export const usualSp = (sim, k, f = -1) => { if (!(f >= 0 && SPECIES[k].forms && SPECIES[k].forms.length > 1)) return sim.usualN[k];
  let u = sim.T.speciesShare !== 1 ? sim.usualN[k] * sim.T.speciesShare : sim.usualN[k]; if (formShares(sim.T, k, 0)) u *= formFamily(sim.T, k, f); return u; };
// (ROUND TWENTY-NINE, "Room for fishers" (`fisherRoom`), the game's maker's pick: "B: room for about ten". A fisher weighs seven tonnes, so its family is 4 and its
// maximum 6 (a family and a half); six is few, and fishers died out on about half the islands. The most of a kind there is room for: with the dial above 0 that
// many fishers, else a family and a half as before. Only the room: a run starts with the same family, and the helping hands count "few" against it as before)
const roomSet = (T, k) => T.fisherRoom > 0 && k === FISHER_K, overU = (T) => 1 + 1 / Math.max(0.01, T.handCrowd);
const mostOf = (sim, k, f) => roomSet(sim.T, k) ? sim.T.fisherRoom : usualSp(sim, k, f) * overU(sim.T);
// (once a day: how many more young each kind has room for, less a place kept for each female carrying eggs not laid yet)
// (round fifteen: with "A room for each species", each species of each kind, in the kind's four places: `sim.roomW` 4)
export function roomDay(sim) {
  const T = sim.T, n = SPECIES.length, W = spRoom(T) ? 4 : 1; if (!sim.roomNow || sim.roomW !== W) { sim.roomNow = new Float32Array(n * W); sim.roomW = W; }
  fewDay(sim);
  if (!(T.handCrowd > 0) || !sim.usualN) { sim.roomNow.fill(1e9); return; }
  const carrying = new Int32Array(n * W); for (const b of sim.animals) if (b.alive && b.sex === 1 && b.gravid > 0) carrying[roomIx(sim, b)]++;
  for (let k = 0; k < n; k++) { const nf = W === 4 ? Math.min(4, (SPECIES[k].forms || [0]).length) : 1;
    for (let f = 0; f < nf; f++) { const C = crowdOf(sim, k, W === 4 ? f : -1), i = k * W + f;
      const r = T.crowdSex > 0 ? Math.max(0, Math.floor(C.most / 2 - C.cF)) + Math.max(0, Math.floor(C.most / 2 - C.cM)) : Math.max(0, Math.floor(C.most - C.cnt));
      sim.roomNow[i] = Math.max(0, r - carrying[i]); } }
}
// (ROUND TWENTY-THREE, "Help for the few counts each species" (`fewSpecies`). Measured in round twenty-two: the balancing hands "Fewer means more
// eggs", "Fewer means less death" and "Fewer of one sex, less death" counted the whole kind, so a mid hunter species down to its last two was never
// "few" while the kind's other species were about (the kind's count was 8 at the median when a species was lost). With it on and "A room for each
// species" on, each species of a kind of several is counted on its own against its own usual number (`usualSp`), as the room is: `sim.fewSp[k * 4 + f]`
// how far below it, `sim.fewSexSp[(k * 4 + f) * 2 + sex]` each sex against half of it. A kind of one species: its one species is the whole kind, so the
// numbers are the kind's own, as before. Off: `sim.fewSp` is null and the hands read the kind's `sim.few` and `sim.fewSex`. Once a day, after countKinds)
export const fewOn = (T) => T.fewSpecies > 0 && spRoom(T);
export const fewIx = (a) => a.k * 4 + ((a.form | 0) & 3);
function fewDay(sim) {
  if (!fewOn(sim.T) || !sim.usualN) { sim.fewSp = null; sim.fewSexSp = null; return; }
  const n = SPECIES.length; if (!sim.fewSp) { sim.fewSp = new Float32Array(n * 4); sim.fewSexSp = new Float32Array(n * 8); }
  const N = new Int32Array(n * 4), M = new Int32Array(n * 4);
  for (const b of sim.animals) if (b.alive) { const j = fewIx(b); N[j]++; if (!b.sex) M[j]++; }
  for (let k = 0; k < n; k++) { const many = (SPECIES[k].forms || [0]).length > 1;
    for (let f = 0; f < 4; f++) { const j = k * 4 + f, u = usualSp(sim, k, many ? f : -1);
      sim.fewSp[j] = Math.max(0, 1 - N[j] / u); sim.fewSexSp[j * 2] = Math.max(0, 1 - (M[j] - 1) / (u / 2)); sim.fewSexSp[j * 2 + 1] = Math.max(0, 1 - (N[j] - M[j] - 1) / (u / 2)); } }
}
// (how few its own are, for "Fewer means more eggs": its species' with "Help for the few counts each species", else its kind's)
export const fewOf = (sim, a) => sim.fewSp ? sim.fewSp[fewIx(a)] : sim.few[a.k];
// WHERE THE EGGS GO: on the island never in water nor at its edge (the game's maker, 2027-01-01, at a nest half in the river: "a poor choice for a nest location"): where she stands if it is dry for NEST_DRY metres
// all round, else the nearest such place a few steps off; null: none near, and she waits
const NEST_DRY = 5;
export function nestPlace(w, a, free = () => true) {
  const dry = (x, y) => { if (!w.canWalk(x, y, a) || !free(x, y) || w.depthAt(x, y) > 0) return false; for (let i = 0; i < 8; i++) for (const r of [NEST_DRY / 2, NEST_DRY]) if (w.depthAt(x + Math.cos(i * Math.PI / 4) * r, y + Math.sin(i * Math.PI / 4) * r) > 0) return false; return true; };
  if (!w.island || dry(a.x, a.y)) return [a.x, a.y]; const own = w.stretchAt(a.x, a.y, a.m);
  for (let r = 3; r <= 45; r += 3) { const n = Math.ceil(r * 1.5); for (let i = 0; i < n; i++) { const t = a.h + i / n * Math.PI * 2, x = a.x + Math.cos(t) * r, y = a.y + Math.sin(t) * r; if (dry(x, y) && w.stretchAt(x, y, a.m) === own) return [x, y]; } } return null;
}
function layNest(sim, a) {
  const T = sim.T, w = sim.world, t = w.type[a.cell];
  // (on the island the fine cells say where she can stand: a 20 m cell by a lake may count as water and still hold her spot)
  if ((!w.island && (t === DEEP || t === FORD || (t === POND && w.pondsFull))) || !w.canWalk(a.x, a.y, a)) { a.gravid = sim.tick + DS(6); return; }
  const at = nestPlace(w, a, (x, y) => !(w.obstacles && T.trees > 0 && PH.inObstacle(w.obstacles, T, x, y, a.h, a.bodyS, a.bodyR, a.m))); if (at === null) { a.gravid = sim.tick + DS(6); return; }
  // (BREEDING GROUNDS: she lays at her kind's breeding ground, waiting up to four days past her time to get there)
  let atGround = false;
  if (T.breedGrounds > 0 && sim.breeding.length) { const bg = groundOf(sim, a); if (bg !== null) { atGround = Math.hypot(bg.x - a.x, bg.y - a.y) <= GROUND_R; if (!atGround && sim.tick - a.lastBred < (T.gravidYears + 0.2) * TPY && !(T.groundsWay > 0 && Math.hypot(bg.x - a.x, bg.y - a.y) > GROUND_R * 2)) { a.gravid = sim.tick + DS(6); return; } } }
  // ("Fewer means more eggs": a kind below its usual numbers lays more, the extra free)
  // ("Many means fewer eggs", the real-time lab: a kind above its usual numbers lays fewer; a clutch can come to nothing)
  // (its kind counted as it stands now, with the eggs already lying in its nests: never more eggs than would take it past the
  // point where the brake stops all laying)
  let crowd = 1, room = 1e9, rF = 0, rM = 0;
  // (round two, "The old make room": an animal in the last quarter of its life is not counted, so the young that will replace the
  // old hatch while the old are still about: a kind that sits at its brake gets young every few seasons, not all at once when a
  // whole age group dies off, and never ages out all of one sex together)
  // (ROUND THREE, the game's maker: "no mating or egg hatching if the population is at maximum. And more eggs if the population is
  // lower than the desired amount." With "Each sex its own half": each sex counted against half the kind's maximum, young and eggs
  // too, and the eggs laid are of the sex with room, so a kind at its maximum with its males gone still lays males)
  if (T.handCrowd > 0 && sim.usualN) { const f = spRoom(T) ? a.form | 0 : -1, C = crowdOf(sim, a.k, f), u = roomSet(T, a.k) ? C.most / overU(T) : usualSp(sim, a.k, f);   // (round fifteen: her species' own count, with a room for each species)
    crowd = Math.max(0, 1 - T.handCrowd * Math.max(0, C.cnt / u - 1)); room = Math.max(0, Math.floor(C.most - C.cnt));
    if (T.crowdSex > 0) { rF = Math.max(0, Math.floor(C.most / 2 - C.cF)); rM = Math.max(0, Math.floor(C.most / 2 - C.cM)); room = rF + rM; crowd = 1; } }
  const c = clutchOf(a.adult, a.g, T); if (SPECIES[a.k].small === true && T.smallBreed > 0) { c.food /= 1 + T.smallBreed; c.n += Math.round(T.smallBreed); }
  // (round twelve, "Small kinds breed faster and cheaper": and more eggs a clutch, one more for each 1 (a body of a few kilograms lays one
  // egg by the size rule; with the gap alone shorter, 50-year runs showed no more eggs a year, as the breeding season held them))
  const can = Math.min(c.food, a.energy * 0.6), n = Math.min(room, Math.max(crowd < 1 ? 0 : 1, Math.round(c.n * can / c.food * (T.handEggs > 0 ? 1 + T.handEggs * fewOf(sim, a) : 1) * crowd)));
  // (round two: she pays for the eggs she lays, each its share of the clutch: a clutch cut short by "Many means fewer eggs" costs her less)
  a.energy -= T.payLaid > 0 ? Math.min(can, c.food * n / c.n) : can; a.gravid = 0;
  if (n < 1) { a.mate = null; sim.tally[a.k].crowdNoClutch = (sim.tally[a.k].crowdNoClutch || 0) + 1; return; }
  // (round three: each egg's sex chosen as it is laid, to the sex with the more room; a tie a coin toss)
  let sexes = null; if (T.crowdSex > 0 && T.handCrowd > 0 && sim.usualN) { sexes = []; for (let i = 0; i < n; i++) { const f = rF > rM || (rF === rM && sim.rng.next() < 0.5); sexes.push(f ? 1 : 0); if (f) rF--; else rM--; } }
  if (sim.roomNow) { const i = roomIx(sim, a); sim.roomNow[i] = Math.max(0, sim.roomNow[i] - n + 1); }   // (her place was kept for her from her mating: see mateWith)
  const nest = { sexes, x: at[0], y: at[1], cell: w.cellAt(at[0], at[1]), bank: a.bank, lin: a.lin, k: a.k, n, each: c.each, momG: a.g, dadG: a.mate ? a.mate.g : a.g, mom: a, mother: a, momId: a.id, dadId: a.mate ? a.mate.id : 0, form: a.form,
    laid: sim.tick, hatchAt: sim.tick + Math.round(T.incubateYears * TPY), lossAt: sim.tick + Math.round(TPY / 20), gen: a.gen + 1, alive: true, atGround };
  tell(sim, a, EV.LAID, n, atGround ? 1 : 0);
  a.mate = null; a.nest = nest; sim.nests.push(nest); sim.lines[a.lin].eggs += n; sim.tally[a.k].eggs += n; sim.tally[a.k].clutches++; if (atGround) sim.tally[a.k].nestsAtGround++;
}
function stepNests(sim) {
  const N = sim.nests, T = sim.T, tick = sim.tick, rng = sim.rng; let dead = 0;
  for (let i = 0; i < N.length; i++) {
    const nest = N[i]; if (!nest.alive) { dead++; continue; }
    if (nest.sea === true) continue;   // (round thirteen: a turtle's nest on the beach is the sea's to hatch (sea.js); it is here so the land's egg eaters find it)
    const mom = nest.mom !== null && nest.mom.alive ? nest.mom : null;
    // once a twentieth of a year (LIFE clock): small egg eaters take their share, unless she is there to stop them
    if (tick >= nest.lossAt) {
      nest.lossAt += Math.round(TPY / 20);
      const guard = mom !== null && Math.abs(mom.x - nest.x) + Math.abs(mom.y - nest.y) < 90 ? T.guardBlock * mom.g[G.care] : 0, p = T.nestLoss / 20 * (1 - guard);
      let left = 0; for (let k = 0; k < nest.n; k++) if (rng.next() >= p) { if (nest.sexes) nest.sexes[left] = nest.sexes[k]; left++; }
      nest.n = left;
    }
    if (nest.n < 1) { nest.alive = false; if (mom !== null) mom.nest = null; dead++; continue; }
    if (tick >= nest.hatchAt) {
      const G2 = sim.S.genetics, ln = sim.lines[nest.lin];
      for (let k = 0; k < nest.n; k++) {
        const gn = inherit(nest.momG, nest.dadG, rng, G2.mutation, G2.lookMutation); let hx = nest.x + (rng.next() - 0.5) * 8, hy = nest.y + (rng.next() - 0.5) * 8;
        // (round twenty-four, with "Walks find their way out": a hatchling comes out only where it can stand; a spot in the
        // lake or on the cliff by the nest is the nest's own (its mother stood there to lay). Five little scavengers hatched into a lake
        // by its shore and stood in it, unable to wade out, until they starved)
        if (T.routeCorner > 0 && sim.world.island && !sim.world.canWalk(hx, hy, LIGHT)) { hx = nest.x; hy = nest.y; }
        if (sim.world.fence !== null && sim.world.fence.crosses(nest.x, nest.y, hx, hy)) { hx = nest.x; hy = nest.y; }
        const a = makeAnimal(sim, nest.k, nest.lin, gn, hx, hy, 0);
        if (nest.sexes) a.sex = nest.sexes[k];
        if ((nest.form | 0) !== a.form) { a.form = nest.form | 0; if (formShares(T, a.k, 0)) { fitGenes(sim, a); a.energy = a.eMax; } }   // (round eleven: its mother's species within the kind; round sixteen: its body for its species)
        a.gen = nest.gen; a.mom = nest.momId; a.dad = nest.dadId; a.mother = nest.mother; a.lastBred = -1e9; a.bornX = nest.x; a.bornY = nest.y; a.bornB = nest.bank; tell(sim, a, EV.BORN, 0, nest.atGround ? 1 : 0, nest.momId);
        if (mom !== null) { a.homeX = mom.homeX; a.homeY = mom.homeY; if (mom.careSteps > TPD) { a.momRef = mom; mom.dependents++; } if (T.familyYoung > 0) a.grp = mom.grp; }
        sim.animals.push(a);
      }
      ln.hatched += nest.n; sim.tally[nest.k].hatched += nest.n; if (mom !== null) { mom.nest = null; mom.kids += nest.n; tell(sim, mom, EV.HATCHED, nest.n); }
      nest.alive = false; dead++;
    }
  }
  if (dead > 16 || dead > N.length / 2) { let k = 0; for (let i = 0; i < N.length; i++) if (N[i].alive) N[k++] = N[i]; N.length = k; }
}
// (RAIDING A NEST, round eight: the raider eats at its own rate, its meat bite counted the day's multiple, as at a carcass, and stops
// when full. The egg it breaks into is lost to the nest at once; what it leaves of it lies there for the next raider (nest.cut, kg).
// The old lab took at least one whole egg a step, which there was a fortieth of a day: here a step is seconds, and a 3 kg scavenger
// swallowed a 12 kg three-horn egg in each, so it now eats what it can bite)
function raidNest(sim, a, nest, dt) {
  if (!nest.alive || (nest.n < 1 && !(nest.cut > 0))) { a.thinkAt = sim.tick; return; }
  const T = sim.T, per = T.eggFood * a.eff[7] * ANIMAL_FOOD, room = (a.eMax - a.energy) / per + 0.001;
  let kg = a.meatBite * dt / 60 * DAYX * a.eatK; if (kg > room) kg = room;
  let ate = 0, broke = 0;
  while (kg > 1e-9) {
    if (!(nest.cut > 0)) { if (nest.n < 1) break; nest.n--; nest.cut = nest.each; broke++; }
    const t = kg < nest.cut ? kg : nest.cut; nest.cut -= t; kg -= t; ate += t;
  }
  if (ate > 0) gain(sim, a, ate * per, wetMeat);
  sim.lines[a.lin].raids += broke; sim.tally[a.k].eggsRaided += broke; sim.tally[nest.k].eggsLost += broke; sim.tally[a.k].eggKg += ate;
  if (nest.sea === true && broke > 0) { if (nest.dugAt === undefined) sim.note('A ' + sim.lines[a.lin].name + ' dug up a turtle\'s nest on the beach'); sim.tally[a.k].turtleEggs += broke; nest.dugAt = sim.tick; nest.dugBy = a.k; }   // (round thirteen: a turtle's nest dug up)
  if (a.energy >= a.eMax * 0.985 || (nest.n < 1 && !(nest.cut > 0))) a.thinkAt = sim.tick;
}

// (the run log: a plant eater going hungry: how full is the patch it stands on, and how full is the fullest patch
// within the distance it looks, and within a day's walk? A patch is three cells by three, as it feeds from; "full"
// counts the plants it can reach and digest, against what that ground holds when nothing has grazed it. If the
// fullest patch a day's walk off is many times fuller than where it starves, the fault is in how it finds ground.
// One starving animal in four is asked, to keep the cost down)
const PATCH = new Float32Array(31 * 31), PATCH_FULL = new Float32Array(31 * 31);
function richNear(sim, a, Y) {
  const w = sim.world, cx = a.cell % w.W, cy = (a.cell / w.W) | 0;
  const V = [a.eff[0] * QUAL[0], a.eff[1] * QUAL[1] * a.hShrub, a.eff[2] * QUAL[2] * a.hHigh];
  if (V[0] < 0.05 && V[1] < 0.05 && V[2] < 0.05) return;
  const walk = Math.max(1, Math.min(14, Math.round(a.walk * DAY_SECS * 0.12 / CELL))), look = Math.max(3, Math.min(10, Math.round(Math.max(a.seeD, a.nose) / CELL * 0.6))), R = walk + 1, N = 2 * R + 1;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const nx = cx + dx, ny = cy + dy; let v = 0, f = 0;
    if (nx >= 0 && ny >= 0 && nx < w.W && ny < w.H) { const nc = ny * w.W + nx; if (w.type[nc] !== DEEP && w.type[nc] !== FORD && (w.bank[nc] === a.bank || a.bank === 2)) for (let l = 0; l < 3; l++) { if (V[l] < 0.05) continue; v += w.amt[l][nc] * V[l]; f += w.cap[l][nc] * V[l]; } }
    PATCH[(dy + R) * N + dx + R] = v; PATCH_FULL[(dy + R) * N + dx + R] = f;
  }
  let here = 0, bestLook = 0, bestWalk = 0;
  for (let dy = -walk; dy <= walk; dy++) for (let dx = -walk; dx <= walk; dx++) {
    const d2 = dx * dx + dy * dy; if (d2 > walk * walk) continue;
    let v = 0, f = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = (dy + j + R) * N + dx + i + R; v += PATCH[k]; f += PATCH_FULL[k]; }
    if (f <= 0) continue; const full = v / f;
    if (d2 === 0) here = full; if (full > bestWalk) bestWalk = full; if (d2 <= look * look && full > bestLook) bestLook = full;
  }
  Y.starving++; Y.patchHere += here; Y.patchLook += bestLook; Y.patchWalk += bestWalk;
}

// ---------------------------------------------------------------- once a day: growing, ageing, breeding, leaving home ----
function daily(sim, a) {
  const T = sim.T, tick = sim.tick, rng = sim.rng, g = a.g, e = a.energy / a.eMax;
  // (the run log: where it stood today, how far it walked, how long since it drank, whether it is going hungry)
  { const Y = sim.tally[a.k], w = sim.world, c = a.cell, wdv = w.water().d[c];
    Y.days++; Y.herdSum += a.herdN; Y.need += a.restSec * DAY_SECS; if (a.grow < 1) Y.yNeed[bandOf(a.grow)] += a.restSec * DAY_SECS; Y.sinceDrink += (tick - a.drankAt) / TPD; Y.moved += a.odo; Y.walkE += a.walkE; a.walkE = 0; if (a.grow >= 1) { Y.movedG += a.odo; Y.daysG++; } a.odo = 0; if (wdv < 1e6) Y.waterD += wdv * CELL;
    if (w.cap[0][c] > 0) Y.lowHere += w.amt[0][c] / w.cap[0][c]; if (w.cap[1][c] > 0) Y.shrubHere += w.amt[1][c] / w.cap[1][c];
    if (e < 0.3) { Y.hungryDays++; if ((a.eats & B_MEAT) === 0 && (a.id & 3) === 0) richNear(sim, a, Y); }
    // (round seven: how close it keeps to its herd, how near a big armed herd animal a smaller plant eater is, its alarm)
    if ((a.eats & B_MEAT) === 0) { if (a.nearD >= 0) { Y.spacing += a.nearD; Y.spacingN++; } if (a.adult < 1000 && a.grow >= 1) { Y.smallDays++; if (a.gD >= 0 && a.gD < 60) Y.nearArmed++; } Y.alarm += a.alarm; Y.alarmN++; } }
  // (round six, the run log: how far grown animals roam, and what hunters have near them; watching only, no random numbers)
  if (a.grow >= 1) { const Y = sim.tally[a.k];
    if (a.dX >= 0) { const d = Math.hypot(a.x - a.dX, a.y - a.dY); Y.roamDay += d; Y.roamN++; if (a.dE < 0.5) { Y.roamHungry += d; Y.roamHungryN++; } }
    a.dX = a.x; a.dY = a.y; a.dE = e; Y.roamHome += Math.hypot(a.x - a.homeX, a.y - a.homeY); Y.homeN++;
    if ((a.eats & B_MEAT) !== 0) { let p = 0, o = 0; for (const b of sim.animals) { if (!b.alive || (b.eats & B_MEAT) !== 0) continue; const d = Math.hypot(b.x - a.x, b.y - a.y); if (d < 300) p = 1; if (d < 500 && failOf(sim, b) > 0) o = 1; if (p && o) break; }
      Y.nearPrey += p; Y.nearOld += o; Y.nearN++; } }
  if (a.alarm > 0) { a.alarm *= 0.6; if (a.alarm < 0.005) a.alarm = 0; }
  if (a.grow < 1) {
    // (the real-time lab: it grows a little at every step (growOn), not once a day: on the life clock a day is a quarter of a
    // year, and a once-a-day spurt doubled a hatchling's body overnight while its reserves stayed as they were)
  } else {
    // old age: the chance of dying each day climbs steeply as its lifespan runs out
    const age = tick - a.born, life = a.lifeSteps;
    // (round five, "The very old fail": its time runs out at its own age, drawn at birth on these same odds (animals.js endShare); in
    // the days before that its body fails, so a hunter has usually taken it first)
    // (round six: its end is "The very old live on" days later than that, and never with "No death of old age")
    if (failOn(T)) { if (!(T.oldNever > 0) && age >= endTick(sim, a)) { die(sim, a, OLD); return; } }
    else if (age > life * 0.75 && rng.next() < TPD / (0.1 * life) * Math.exp((age - life) / (0.1 * life))) { die(sim, a, OLD); return; }
  }
  if (a.health < 1 && e > 0.2) { a.health += a.healDay; if (a.health > 1) a.health = 1; }
  dailyHealth(sim, a);
  if (!a.alive) return;
  // its home range follows where it actually lives
  a.homeX += (a.x - a.homeX) * 0.04; a.homeY += (a.y - a.homeY) * 0.04;
  if (T.groundSize > 0 && a.sex === 0 && a.grow >= 1 && g[G.territory] > HOLD_AT) claimGround(sim, a);
  if (T.callsADay > 0 && a.sex === 0 && a.grow >= 1) a.callsDue = Math.floor(T.callsADay) + (T.callsADay % 1 > 0 && rng.next() < T.callsADay % 1 ? 1 : 0);
  fitMass(sim, a);
}
// (grown: a herd animal stays; a loner leaves to find ground of its own, and a few of those cross the river)
function grownUp(sim, a) {
  const g = a.g, rng = sim.rng, w = sim.world, tick = sim.tick;
  if (a.momRef !== null) { a.momRef.dependents--; a.momRef = null; }
  sim.tally[a.k].grewUp++;
  if (sim.T.femaleLead > 0 && a.sex === 1 && a.grp !== null) packLead(sim, a.grp);   // (round twenty-four: a daughter grown bigger than the leader leads from now)
  // (round two: her young that grew up, counted on the mother for her life's tally, alive or not)
  // (round three: and on her life's record if she has died since, so young she left still growing count for her too: round two's
  // record was closed at her death, and her last clutch, still growing, was never counted, which made each female's young look short of 2)
  if (a.mother) { a.mother.raised++; if (a.mother.life) a.mother.life[1]++; a.mother = null; }
  // (raised in a family group: a daughter stays in it; a son has already left, at nearly grown)
  if (a.famRef !== null) a.famRef = null;
  if (a.left) return;
  if (a.grp !== null && sim.T.familyYoung > 0 && (a.eats & B_MEAT) !== 0) { if (a.sex === 1 || packMale(sim, a)) { a.homeX = a.grp.x; a.homeY = a.grp.y; return; } leaveFamily(sim, a); return; }
  if (rng.next() < g[G.herding] * 0.9 && sim.S.balance.herds) return;
  setOut(sim, a);
}
// (nearly grown in a family group: a young male leaves to find ground of his own; a young female stays in the group)
function leaveFamily(sim, a) {
  if (a.sex === 1 || a.left || packMale(sim, a)) return;
  const gd = a.grp;
  a.left = true; a.grp = null; tell(sim, a, EV.LEFT); setOut(sim, a);
  if (sim.T.leaveTwo > 0 && gd !== null && a.k === RAPTOR_K && a.state === CROSS) leaveTwo(sim, a, gd);
}
// (ROUND TWENTY-SIX, "A young raptor leaves with a brother or sister", the game's maker's choice: "It leaves with a brother or sister that grew up with
// it". Before this a young male leaving his pack set out alone for ground of his own, 250 to 600 m off, and was alone until he met others. Now he
// takes one of his pack that grew up with him: of his own species, grown or nearly (three quarters grown or more), not the pack's top male, not its
// biggest grown female, not a mother with young or eggs; the same mother first, else the nearest in age within a year. It goes with him to the same
// place (and, unlike a son, a daughter goes too), and after they keep together (think, kin 8) until either is in a pack; two raptors alone together a
// quarter day make a pack of two (pairUp). With none such, he leaves alone, as before. `leaveTwo` below 1 is the chance he takes one)
function leaveTwo(sim, a, gd) {
  const tick = sim.tick; let big = null, best = null, bs = 1e18;
  for (const b of sim.animals) if (b.alive && b.k === a.k && b.grp === gd && b.sex === 1 && b.grow >= 1 && (big === null || b.m > big.m)) big = b;
  for (const b of sim.animals) {
    if (b === a || !b.alive || b.k !== a.k || b.form !== a.form || b.grp !== gd || b.ground !== null || b.grow < 0.75 || b.left || b === gd.male || b === gd.lead || b === big) continue;
    if (b.dependents > 0 || b.nest !== null || b.gravid > 0 || packMale(sim, b) || b.state === FLEE || b.state === FIGHT) continue;
    const ageGap = Math.abs(b.born - a.born); if (ageGap > TPY && b.mom !== a.mom) continue;
    const sc = (b.mom === a.mom && a.mom !== 0 ? 0 : 1e9) + ageGap; if (sc < bs) { bs = sc; best = b; } }
  if (best === null || (sim.T.leaveTwo < 1 && sim.rng.next() >= sim.T.leaveTwo)) return;
  const b = best; if (b.momRef !== null) { b.momRef.dependents--; b.momRef = null; } b.famRef = null;
  b.left = true; b.grp = null; b.joinG = null; if (gd.lead === b) packLead(sim, gd); tell(sim, b, EV.LEFT);
  b.state = CROSS; b.tx = a.tx; b.ty = a.ty; b.way = a.way; b.wx = a.wx; b.wy = a.wy; b.homeX = a.homeX; b.homeY = a.homeY; b.pace = BRISK; b.until = a.until + DS(1); b.thinkAt = tick + ST(6); b.target = null; b.food = null;
  a.why = WHY_LEAVE_TWO; b.why = WHY_LEAVE_TWO; a.sibRef = b; b.sibRef = a; sim.tally[a.k].leftTwo++;
}
// (it leaves home to find ground of its own; a few cross the river)
function setOut(sim, a) {
  const g = a.g, rng = sim.rng, w = sim.world, tick = sim.tick;
  const was = a.grp; a.grp = null;
  if (was !== null && was.lead === a) packLead(sim, was);   // (round twenty-four: the leading female has left, the next biggest leads)
  const cross = sim.S.world.river && w.fordRows.length > 0 && a.bank !== 2 && rng.next() < sim.S.balance.crossing;
  if (cross) {
    // to the nearest ford, then well into the far bank
    let fy = w.fordRows[0]; for (const r of w.fordRows) if (Math.abs((r + 0.5) * CELL - a.y) < Math.abs((fy + 0.5) * CELL - a.y)) fy = r;
    const fx = w.riverX(fy) * CELL, side = a.bank === 0 ? 1 : -1;
    a.state = CROSS; a.why = 18; a.tx = fx - side * 50; a.ty = (fy + 0.5) * CELL; a.way = 1;
    a.wx = Math.max(10, Math.min(w.width - 10, fx + side * (200 + 300 * rng.next()))); a.wy = Math.max(10, Math.min(w.height - 10, (fy + 0.5) * CELL + (rng.next() - 0.5) * 300));
    a.homeX = a.wx; a.homeY = a.wy; a.pace = BRISK; a.until = tick + secs((Math.hypot(a.tx - a.x, a.ty - a.y) + Math.hypot(a.wx - a.tx, a.wy - a.ty)) / (a.walk * a.slow + 0.01) * 2) + DS(4); a.thinkAt = tick + ST(6);
  } else {
    const ang = rng.next() * 6.283, far = (250 + 350 * rng.next()) * (0.5 + g[G.roaming]);   // (a roamer settles farther from where it hatched)
    let hx = a.x + Math.cos(ang) * far, hy = a.y + Math.sin(ang) * far;
    hx = Math.max(10, Math.min(w.width - 10, hx)); hy = Math.max(10, Math.min(w.height - 10, hy));
    const c = w.cellAt(hx, hy); if (w.type[c] === DEEP || (w.bank[c] !== a.bank && a.bank !== 2)) return;
    a.homeX = hx; a.homeY = hy; a.state = CROSS; a.why = 18; a.tx = hx; a.ty = hy; a.way = 0; a.pace = BRISK; a.until = tick + secs(Math.hypot(hx - a.x, hy - a.y) / (a.walk * a.slow + 0.01) * 2) + DS(4); a.thinkAt = tick + ST(6);
  }
}

// (A MALE HOLDS A GROUND. Once a day a grown male of a kind that holds ground looks where he is: in a ground whose male
// has died he takes it, and its females with it; in a ground another male holds he holds none, and is a male without a
// ground; on land nobody holds he makes it his. A holder's ground goes with his home, and is as wide as his Territory)
function claimGround(sim, a) {
  const T = sim.T, r = T.groundSize * a.g[G.territory];
  if (a.ground !== null) { const gd = a.ground; gd.x = a.homeX; gd.y = a.homeY; gd.r = r; a.landless = false; return; }
  if (a.state === CROSS && sim.tick < a.until) return;   // (not while it is still on its way to new ground)
  // (a pack male lives in the ground he was born in while its male lives; when he dies, the pack male takes it)
  if (packMale(sim, a)) {
    const gd = a.grp; a.landless = false; a.homeX = gd.x; a.homeY = gd.y;
    if (gd.male !== null && gd.male !== a) return;
    gd.male = a; gd.since = sim.tick; gd.r = r; a.ground = gd; a.grp = null; if (!sim.grounds.includes(gd)) sim.grounds.push(gd); return;
  }
  let open = null, held = false;
  let pals = false;
  const own = T.ownSpecies > 0;   // (round fourteen: a ground is of one species: its male's, and so its females' and young)
  for (const gd of sim.grounds) { if (gd.lin !== a.lin || (own && gd.form !== a.form)) continue; if (Math.hypot(a.x - gd.x, a.y - gd.y) >= gd.r) continue; if (gd.male === null) { if (open === null) open = gd; } else if (gd.male !== a.partner) held = true; else pals = true; }
  if (held || (pals && open === null)) { a.landless = true; return; }   // (in another's ground, or sharing his partner's)
  const gd = open !== null ? open : { male: null, x: a.x, y: a.y, r, lin: a.lin, k: a.k, form: a.form, since: sim.tick, females: 0, young: 0, males: 0 };
  if (open === null) sim.grounds.push(gd); else gd.since = sim.tick;
  gd.male = a; a.ground = gd; a.landless = false; a.homeX = gd.x; a.homeY = gd.y; gd.r = r; tell(sim, a, EV.GROUND);
}
// (once a day: how many females and young each ground holds, and an open ground nobody lives in any more is forgotten)
export function groundsDay(sim) {
  const L = sim.grounds; if (!L.length) return;
  for (const gd of L) { gd.females = 0; gd.young = 0; gd.males = 0; }
  for (const a of sim.animals) { const gd = a.grp; if (gd === null) continue; if (a.grow >= 1 && a.sex === 1) gd.females++; else if (a.grow < 1) gd.young++; else if (a.sex === 0 && packMale(sim, a)) gd.males++; }
  let k = 0; for (const gd of L) if (gd.male !== null || gd.females > 0 || gd.young > 0 || gd.males > 0) L[k++] = gd; L.length = k;
  if (sim.T.femaleLead > 0) for (const gd of L) packLead(sim, gd);   // (round twenty-four: who leads each raptor pack)
}

// ---------------------------------------------------------------- dying, and what is left ----
// (round twenty-one, "A pack takes in a lone male too": a male taken in, while the pack's leader lives (no female mates with him; checked again as they meet,
// as he may have been taken in on her way to him))
// (a male that holds a ground is nobody's pack male: he is never held back. Found after the first 54 islands: a male taken in who then won a ground in a
// contest kept his old standing, so he led a pack and could father nothing; on some islands every male ended so and the raptors laid no more eggs)
// (round twenty-two, "A male taken in may father young" (the game's maker: "Drop it: a male taken in may father young too"): with it above 0 nobody is
// held back; the contests between males that the lab already has decide who mates)
export const heldBack = (T, b) => T.maleJoin > 0 && !(T.joinFather > 0) && b.ground === null && b.grp !== null && b.joinG === b.grp && b.grp.male !== null && b.grp.male !== b && b.grp.male.alive;
// (ROUND TWENTY-THREE, "The leader mates first" (`leaderFirst`). Asked whether a male taken in should keep fathering about half a pack's young, the
// game's maker answered: "He may, but only with a female the leader has not mated this year". A female mates once a season in the lab, so a female the
// leader has mated is not ready again that season anyway; what the rule changes is the order: the leader has the first claim on every female while he
// lives, and a male taken in may have her only once it is plain the leader will not: when she has been ready LEAD_FIRST (half a day, a quarter of the
// season) without him, or her season is nearly over (less than half of LEAD_FIRST left). "This year" is the breeding season (inSeason; with no season,
// the lab's year of 4 days): `seasonNo`. At the edges: a leader not yet grown has no claim (he cannot father young); a leader hurt or away keeps his claim
// for LEAD_FIRST all the same, as he may come back to her; a leader who dies or loses his ground is followed as before (the heir, or the winner), and
// the new leader's claim runs from when she came ready, so a female who has waited is not made to wait again. A female he did mate this season is never
// a taken-in male's that season. With "A male taken in may father young" at 0 he is held back from all of them while the leader lives, as in round
// twenty-one; with this at 0, as in round twenty-two)
export const LEAD_FIRST = TPD / 2;
export const seasonNo = (sim, tick = sim.tick) => Math.floor(sim.T.breedSeason > 0 ? tick / TPY + sim.T.gravidYears + sim.T.incubateYears - WET_STARTS : tick / TPY);
// (ticks left in the breeding season now: with no season, the rest of the lab's year)
const seasonLeft = (sim, tick = sim.tick) => { const T = sim.T; if (!(T.breedSeason > 0)) return TPY - tick % TPY; const h = ((dayOfYear(tick) / DPY + T.gravidYears + T.incubateYears - WET_STARTS) % 1 + 1) % 1; return Math.max(0, (T.breedSeason - h) * TPY); };
// (the leader whose claim a male taken in waits on, or null: a pack male taken in, his pack's leader alive and not himself)
export const leaderOver = (T, b) => T.maleJoin > 0 && b.ground === null && b.grp !== null && b.joinG === b.grp && b.grp.male !== null && b.grp.male !== b && b.grp.male.alive ? b.grp.male : null;
// (male b may not mate with female f now)
export function heldFrom(sim, b, f) {
  const T = sim.T; if (heldBack(T, b)) return true;
  if (!(T.leaderFirst > 0) || !(T.joinFather > 0)) return false;
  const L = leaderOver(T, b); if (L === null) return false;
  const sN = seasonNo(sim); if (f.matedBy === L.id && f.matedS === sN) return true;
  if (L.grow < 1) return false;
  return !(f.rdyS === sN && sim.tick - f.rdyT >= LEAD_FIRST) && seasonLeft(sim) >= LEAD_FIRST / 2;
}
// (ROUND TWENTY-FOUR, THE BIGGEST FEMALE LEADS A RAPTOR PACK (`femaleLead`), the game's maker's choice: "The biggest female leads the pack (closest to
// what you said; a big change, so a round of its own)", after "I thought maybe some dinosaurs had a matriarch?  In Jurassic Park they described the
// biggest raptor as a female". The pack's leader (`gd.lead`) is its biggest grown female by weight; the others keep to her and go back to her (think).
// Worked out once a day (groundsDay), when a pack is made or takes a female in, and at once when she dies: the next biggest grown female leads. A pack
// with no grown female has none, and keeps to its male as before. Everything else that was the male's stays his: the ground, its contests, the first
// claim on its ready females, the males taken in. At 0 nobody leads, as before)
export function packLead(sim, gd, dead = null) {
  let best = null;
  if (sim.T.femaleLead > 0 && gd.k === RAPTOR_K) for (const b of sim.animals) if (b.alive && b !== dead && b.grp === gd && b.sex === 1 && b.grow >= 1 && (best === null || b.m > best.m)) best = b;
  gd.lead = best;
}
// (round twenty-five, "A pack goes together": a pack mate at or on its way to water or a body; the choices it is left for (ch: 0 nothing,
// 3 rest, 7 keep with the herd, 10 move off, 11 mingle, 12 lie up, 13 slip away, 14 spread out, 15 wary, 16 back to its pack); how far it
// looks for one, and how near it waits)
function packBusy(b) { const s = b.state; return s === DRINK || s === TO_WATER || ((s === FEED || s === TO_FOOD) && b.food !== null && b.food.meat !== undefined); }
const PT_CH = new Uint8Array(32); for (const c of [0, 3, 7, 10, 11, 12, 13, 14, 15, 16]) PT_CH[c] = 1;
const PT_R = 2 * HERD_R, PT_NEAR = 25;
// (the female who leads a's pack, if she is alive, still of it, and not a)
export function leaderOf(a) { const gd = a.ground !== null ? a.ground : a.grp; if (gd === null) return null; const L = gd.lead; return L !== undefined && L !== null && L !== a && L.alive && L.grp === gd ? L : null; }
// (round twenty-one, "A pack takes in a lone male too": who leads when the leader dies. Measured on main and with males taken in: the ground lay
// open until a male with a Territory gene above HOLD_AT came by at his daily look, and a third of the time nobody did within two days, the pack's
// females left without a male. Now the pack's strongest grown male (health times blow), born in it or taken in, leads it at once)
function heirOf(sim, gd, dead) {
  let best = null, bs = 0;
  for (const b of sim.animals) if (b.alive && b !== dead && b.grp === gd && b.sex === 0 && b.grow >= 1 && packMale(sim, b)) { const s = b.health * b.strike; if (s > bs) { bs = s; best = b; } }
  if (best === null) return;
  gd.male = best; gd.since = sim.tick; best.ground = gd; best.grp = null; best.landless = false; best.homeX = gd.x; best.homeY = gd.y; tell(sim, best, EV.GROUND);
}
// ROUND TWENTY-FOUR, A LOUD ALARM: an animal that stands stuck. Every tenth of a day each animal on land is looked at: one that has stayed
// within 5 m of one spot for a whole day while, in at least half of those looks, it was set on going somewhere 10 m or more away (to
// water, to food, to its pack, wandering, following, fleeing, chasing) is counted once for that spell in its kind's year in the run log
// (`stuck_day`), and the lab's news tells of it. Only looks: it changes nothing in the run. 0 when all is well (round twenty-four's fault,
// "Walks find their way out", stood a raptor on one spot for days and starved her)
const STUCK_GO = new Set([WANDER, TO_WATER, FLEE, STALK, CHASE, COURT, FOLLOW, HERD, GUARD, TO_FOOD, CROSS, SEEK]);
export function stuckWatch(sim) {
  const tick = sim.tick;
  for (const a of sim.animals) { if (!a.alive || a.flies || a.swims) continue;
    const tg = (a.state === FOLLOW || a.state === COURT || a.state === STALK || a.state === CHASE) && a.target !== null ? a.target : null, tx = tg !== null ? tg.x : a.tx, ty = tg !== null ? tg.y : a.ty;
    const go = STUCK_GO.has(a.state) && Math.hypot(tx - a.x, ty - a.y) >= 10;
    if (a.skT < 0 || Math.hypot(a.x - a.skX, a.y - a.skY) >= 5) { a.skX = a.x; a.skY = a.y; a.skT = tick; a.skN = 1; a.skGo = go ? 1 : 0; a.skDone = false; continue; }
    a.skN++; if (go) a.skGo++;
    if (!a.skDone && tick - a.skT >= TPD && a.skGo * 2 >= a.skN) { a.skDone = true; sim.tally[a.k].stuckDay++; sim.stuckN = (sim.stuckN || 0) + 1;
      sim.note('Stuck: a ' + sim.lines[a.lin].name + ' has stood a day on one spot while trying to go somewhere (at ' + Math.round(a.x) + ', ' + Math.round(a.y) + ')'); } }
}
export function die(sim, a, cause) {
  if (!a.alive) return null;
  // (round thirteen: a turtle or a hatchling on the sand struck down by a land hunter dies by the sea's rules (its own kind's numbers), its
  // body on the land (sea.js))
  if (a.sea === true) return sim.sea ? sim.sea.dieAshore(a, cause) : null;
  // (Mathozoic Island: AN ANIMAL THAT TRUSTS SOMEONE IS NOT KILLED, for in that game nobody dies: it is left weak, and what was on it leaves it alone for a while, as one spared below. tame.js: it limps to its friend and mends)
  if (a.tm !== null && a.tm.tame && cause !== REMOVED) {
    a.health = Math.max(a.health, a.tm.left); a.bleed = 0; a.wound = 0; a.sick = 0;
    for (const h of sim.animals) if (h.alive && h.target === a && (h.state === STALK || h.state === CHASE || h.state === FIGHT)) { h.state = IDLE; h.target = null; h.nwRef = a; h.nwUntil = sim.tick + TPD / 4; h.thinkAt = sim.tick; stop(h); wake(sim, h); } return null;
  }
  // ("FEWER MEANS LESS DEATH": a kind below its usual numbers is spared some of its deaths; the animal is left weak but alive)
  // (round seven: "Less death on the full-size land too" at 0 keeps the hand to land smaller than the full size)
  // (round three, "Fewer of one sex, less death": a sex below half its kind's family counts as few for its own deaths, so the last
  // females or males of a kind are spared as a kind nearly gone is)
  // (round twenty-three: with "Help for the few counts each species", its species' own numbers and its sex's within its species)
  const fewK = sim.fewSp ? (sim.T.handDeathSex > 0 ? Math.max(sim.fewSp[fewIx(a)], sim.T.handDeathSex * sim.fewSexSp[fewIx(a) * 2 + a.sex]) : sim.fewSp[fewIx(a)])
    : sim.T.handDeathSex > 0 && sim.fewSex ? Math.max(sim.few[a.k], sim.T.handDeathSex * sim.fewSex[a.k * 2 + a.sex]) : sim.few[a.k];
  if (cause !== REMOVED && sim.T.handDeath > 0 && (sim.T.handFull > 0 || sim.world.scale < 0.999) && fewK > 0 && sim.rng.next() < Math.min(0.95, sim.T.handDeath * fewK)) {
    if (a.health < 0.3) a.health = 0.3; if (a.energy < 0.3 * a.eMax) a.energy = 0.3 * a.eMax; if (a.water < 0.4) a.water = 0.4; a.bleed = 0; a.wound = 0; a.sick = 0;
    // (round four, found by a batch: a spared animal was struck again at once and spared again, until one roll went against it: the
    // last duck-bill females on two seeds went so, and their kind with them. Now the hunters on it let it go, as the hand says, and
    // leave it alone for a quarter of a day)
    if (cause === CAUGHT || cause === FOUGHT) for (const h of sim.animals) if (h.alive && h.target === a && (h.state === STALK || h.state === CHASE || h.state === FIGHT)) { h.state = IDLE; h.target = null; h.nwRef = a; h.nwUntil = sim.tick + TPD / 4; h.thinkAt = sim.tick; stop(h); wake(sim, h); }
    sim.tally[a.k].spared[cause]++; tell(sim, a, EV.SPARED, cause); return null;
  }
  a.alive = false; a.cause = cause; stop(a);
  { const h = a.hitBy, blow = h !== null && sim.tick - a.hitAt < 4 * TPD && (cause === FOUGHT || cause === CAUGHT || cause === BLED || cause === INFECTED); tell(sim, a, EV.DIED, cause, blow ? h.k : -1, blow ? h.id : 0); }
  // (round two: a grown female's life, for "each female's young in her life against the two she needs": her young that grew up,
  // and whether she hatched in this run (the run's first animals start part way through their lives))
  if (a.sex === 1 && a.grow >= 1) { const Y = sim.tally[a.k]; Y.femDied++; Y.femRaised += a.raised; if (a.bornX >= 0) { Y.femDiedBorn++; Y.femRaisedBorn += a.raised; } (sim.femLives || (sim.femLives = [])).push(a.life = [a.k, a.raised, a.bornX >= 0 ? 1 : 0, cause]); }
  const ln = sim.lines[a.lin]; ln.deaths[cause]++; if (a.grow < 1) { ln.diedYoung++; ln.deathsYoung[cause]++; sim.tally[a.k].yDeaths[cause * 3 + bandOf(a.grow)]++; }
  if (a.trip !== null) a.trip = null;
  // (the run log: a grown male killed in a contest, or bleeding to death or dying of an infected wound soon after one)
  if (a.sex === 0 && a.grow >= 1 && sim.tick - a.contestAt < 4 * TPD && (cause === FOUGHT || cause === BLED || cause === INFECTED)) sim.tally[a.k].contestDeaths++;
  sim.tally[a.k].deaths[cause * 3 + (a.grow < 1 ? 0 : sim.tick - a.born > 0.75 * a.lifeSteps ? 2 : 1)]++;
  // (round twelve, the fight record: a grown animal killed in a fight, or bleeding or infected within four days of a blow, and the
  // exchange that killed it; only when a rig asks for it)
  if (sim.fightLog && a.grow >= 1 && a.hitBy !== null && (cause === FOUGHT || cause === CAUGHT || ((cause === BLED || cause === INFECTED) && sim.tick - a.hitAt < 4 * TPD))) {
    const f = a.fw && a.fwWith === a.hitBy ? a.fw : null;
    sim.fightLog.push({ t: sim.tick, k: a.k, cause, kg: Math.round(a.m), old: sim.tick - a.born > 0.75 * a.lifeSteps ? 1 : 0, by: a.hitBy.k, byKg: Math.round(a.hitBy.m), byGrown: a.hitBy.grow >= 1 ? 1 : 0, hitDo: a.hitDo, walkBy: a.hitWalk, fight: f, startedByMe: f ? (f.first.id === a.id ? 1 : 0) : -1 });
  }
  // (round five, the run log: how the very old died, those in their failing days: of old age, to a hunter, or of anything else)
  if (failOn(sim.T) && failOf(sim, a) > 0) sim.tally[a.k].veryOld[cause === OLD ? 0 : cause === CAUGHT ? 1 : 2]++;
  // (the run log: a WALK-BY DEATH, killed by a blow, or bleeding or infected within four days of one, from an animal of another
  // kind when neither was hunting the other: what it was doing when struck, and who struck it)
  if ((cause === FOUGHT || ((cause === BLED || cause === INFECTED) && sim.tick - a.hitAt < 4 * TPD)) && a.hitBy !== null && a.hitBy.k !== a.k && a.hitWalk) {
    const Y = sim.tally[a.k], d = a.hitDo; Y.walkBy[a.grow < 1 ? 0 : 1]++; Y.walkByFrom[a.hitBy.k]++;
    Y.walkWhat[d === TO_FOOD || d === FEED || d === GRAZE || d === SEEK || d === FISHING ? 0 : d === TO_WATER || d === DRINK ? 1 : d === FIGHT ? 2 : 3]++;
  }
  if (a.state === STALK || a.state === CHASE) sim.tally[a.k].ends[cause === FOUGHT || cause === CAUGHT || cause === BLED ? END_DRIVEN : END_BROKE]++;   // (it died on the hunt)
  if ((a.state === STALK || a.state === CHASE) && a.target !== null && a.target.tdUntil > sim.tick && (cause === FOUGHT || cause === BLED)) sim.tally[a.k].tdLost++;
  if (a.momRef !== null) { a.momRef.dependents--; a.momRef = null; }
  if (a.nest !== null) { a.nest.mom = null; a.nest = null; }
  if (a.grp !== null && a.grp.lead === a) packLead(sim, a.grp, a);   // (round twenty-four: the leading female dead, the next biggest leads)
  if (a.ground !== null) { const gd = a.ground; gd.male = null; a.ground = null;   // (his ground is open: the next male to come to it takes it, and his females with it)
    if (sim.T.maleJoin > 0 && a.k === RAPTOR_K) heirOf(sim, gd, a); }
  if (a.partner !== null) { a.partner.partner = null; a.partner = null; }
  if (cause === REMOVED) return null;
  // (round seven: a plant eater killed by a hunter, for its herd to notice: "The herd moves off after a kill", "Herds bunch up or spread out")
  // (round eighteen: one of the small kinds killed by a raptor, for its family to notice: "Small kinds leave where family was killed")
  if (sim.T.smallLeave > 0 && (cause === CAUGHT || cause === FOUGHT) && SPECIES[a.k].small === true && a.hitBy !== null && a.hitBy.k === RAPTOR_K) { const K = sim.kills18 || (sim.kills18 = []); K.push({ x: a.x, y: a.y, lin: a.lin, form: a.form, tick: sim.tick }); while (K.length && sim.tick - K[0].tick > TPD) K.shift(); }
  if (cause === CAUGHT && (a.eats & B_MEAT) === 0 && (sim.T.moveOff > 0 || sim.T.herdCycle > 0)) { const K = sim.kills7 || (sim.kills7 = []); K.push({ x: a.x, y: a.y, lin: a.lin, k: a.k, tick: sim.tick }); while (K.length && sim.tick - K[0].tick > TPD) K.shift(); }
  const meat = a.m * sim.T.meatShare * (cause === HUNGER ? 0.6 : 1); sim.tally[a.k].meatMade += meat;
  const c = { x: a.x, y: a.y, bank: a.bank, meat, kg0: meat, lin: a.lin, k: a.k, born: sim.tick, sick: a.sick > 0, len: a.len, by: -1, open: false };
  sim.carcasses.push(c);
  return c;
}
function stepCarcasses(sim) {
  const C = sim.carcasses, tick = sim.tick, maxAge = sim.T.rotDays * 2 * TPD; let k = 0;
  // (round four, the run log: the meat that went bad uneaten, and the carcasses that rotted before they were eaten up)
  for (let i = 0; i < C.length; i++) { const c = C[i], Y = sim.tally[c.k], m0 = c.meat; c.meat *= sim.rot10; if (c.meat >= 1 && tick - c.born < maxAge) { C[k++] = c; Y.rottedKg += m0 - c.meat; } else { Y.rottedKg += m0; if (m0 > 0.1 * c.kg0) Y.rotted++; c.meat = 0; } }
  C.length = k;
  // (round ten, the run log: the bodies of each kind lying about, with a tenth or more of their meat still on them, ten looks a day)
  for (const Y of sim.tally) if (Y) Y.bodyLooks++;
  for (let i = 0; i < k; i++) if (C[i].meat >= 0.1 * C[i].kg0) sim.tally[C[i].k].bodies++;
}
