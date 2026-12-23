// THE RUN LOG: one row a year for each kind of animal the run started with, so that a run can be read afterwards:
// how many there were, what they died of and at what age, what every gene averaged, how the hunts went and what
// stopped a hungry hunter from hunting, what they ate against what they needed, where they stood and how far they
// walked. behaviour.js counts as things happen (sim.tally, one per kind); once a year the counts become a row here.
// The lab's Run log window charts any column; the batch runner writes one file a run (logCsv) and a summary.
import { SPECIES } from './species.js?v=29';
import { TRAITS, NT } from './traits.js?v=29';
import { TPY, TPD } from './world.js?v=29';
import { LINK } from './herds.js?v=29';

export const CAUSE_KEYS = ['old_age', 'hunger', 'thirst', 'hunter', 'fight', 'sickness', 'infected_wound', 'bleeding', 'removed'];
const CAUSE_WORDS = ['old age', 'hunger', 'thirst', 'caught by a hunter', 'killed in a fight', 'sickness', 'an infected wound', 'bleeding', 'removed by hand'];
export const BANDS = ['young', 'grown', 'old'];
// (how a hunt ended)
export const END_KILL = 0, END_BREATH = 1, END_AWAY = 2, END_DRIVEN = 3, END_BROKE = 4;
const END_KEYS = ['kill', 'out_of_breath', 'prey_got_away', 'hurt_or_driven_off', 'broke_off'];
const END_WORDS = ['ended in a kill', 'ended with the hunter out of breath', 'ended with the prey out of reach or the chase too long', 'ended with the hunter hurt or driven off by the prey or its defenders', 'were broken off for something else (a carcass, water, rest, danger, other prey)'];
// (what a hungry grown hunter was doing about it, each time it thought)
export const HUNGRY_TIRED = 0, HUNGRY_NOPREY = 1, HUNGRY_NOTWORTH = 2, HUNGRY_CARCASS = 3, HUNGRY_HUNTING = 4, HUNGRY_OTHER = 5;
const HUNGRY_KEYS = ['too_tired', 'no_prey', 'not_worth_risk', 'to_carcass', 'hunting', 'other_need'];
const HUNGRY_WORDS = ['it was too tired or out of breath to start a hunt', 'nothing it could take was within reach of its senses', 'prey was in reach but none looked worth the risk and the chase', 'it went for a carcass instead', 'it was hunting', 'thirst, rest or danger came first'];

// (the young's food: how far grown they were, and where it came from)
export const YBANDS = ['first_third', 'middle_third', 'last_third'];
const YBAND_WORDS = ['in the first third of growing up', 'in the middle third of growing up', 'in the last third of growing up'];
export const YSOURCES = ['mother', 'own_kind_kills', 'carcasses', 'own_feeding'];
const YSOURCE_WORDS = ['passed on by its mother', 'eaten at kills made by its own kind', 'eaten at other carcasses', 'found itself (plants, insects, fish, eggs)'];
export const SRC_MOTHER = 0, SRC_KILLS = 1, SRC_CARCASS = 2, SRC_OWN = 3;
export const bandOf = (grow) => (grow < 1 / 3 ? 0 : grow < 2 / 3 ? 1 : 2);
// (why an animal called)
export const CALL_KEYS = ['ground', 'mate', 'warning', 'female'];
export const CALL_GROUND = 0, CALL_MATE = 1, CALL_WARNING = 2, CALL_FEMALE = 3;
const CALL_WORDS = ['by a male holding his ground (it also draws females)', 'by a male of a kind that holds no ground, to draw females', 'warning calls: a herd animal that has noticed a hunter', 'by a female ready to breed with no male in reach (round two)'];

export function makeTally() {
  return { eggs: 0, hatched: 0, deaths: new Int32Array(27), hunts: 0, ends: new Int32Array(5), hungry: new Int32Array(6), killsBy: new Int32Array(SPECIES.length * 3), food: 0, need: 0, meatOwn: 0, meatCarrion: 0,
    days: 0, hungryDays: 0, sinceDrink: 0, lowHere: 0, shrubHere: 0, waterD: 0, moved: 0, starving: 0, patchHere: 0, patchLook: 0, patchWalk: 0,
    ready: 0, readyNoMale: 0, readyBlocked: 0, matings: 0, waited: 0, nestDays: 0, setOffs: 0, follows: 0, herdSum: 0,
    // (round four: breeding, the young's food by where it came from and how far grown they were, contests, grounds, calls, herds as groups)
    clutches: 0, grewUp: 0, yFood: new Float64Array(YBANDS.length * YSOURCES.length), yNeed: new Float64Array(YBANDS.length),
    contests: 0, contestsShown: 0, contestsFought: 0, contestDeaths: 0, calls: new Int32Array(CALL_KEYS.length), wentToCall: 0, huntersToCall: 0,
    looks: 0, herdLooks: 0, herdSizeSum: 0, herdBiggest: 0, herdSplits: 0, herdSplitSize: 0, herdJoins: 0,
    // (round five: grown hunters' trips to carcasses and how they paid, hunts chosen over a carcass, hunts begun hungry,
    // kills taken by a bigger hunter, young that joined hunts, and the young's deaths by cause and how far grown they were)
    trips: 0, tripsFed: 0, tripsLeft: 0, tripPay: 0, huntsOver: 0, huntsHungry: 0, droveOff: 0, drivenOff: 0, youngJoined: 0, yDeaths: new Int32Array(27),
    // (round six: walk-by deaths, young and grown, what the dead animal was doing (food, water, standing its ground, else) and who struck it)
    walkBy: new Int32Array(2), walkWhat: new Int32Array(4), walkByFrom: new Int32Array(SPECIES.length),
    // (round six: danger weighed before setting out, kept clear of, warnings, and packs taking down big hunters)
    avoidCarc: 0, avoidWater: 0, waitWater: 0, keepClear: 0, warnings: 0, warnStruck: 0, tdWeighed: 0, tdDeclined: 0, takedowns: 0, tdKills: 0, tdLost: 0,
    // (round six: breeding grounds)
    toGround: 0, readyAtGround: 0, readyNoMaleAtGround: 0, matingsAtGround: 0, nestsAtGround: 0,
    // (round six: deaths the balancing hand spared, by cause)
    spared: new Int32Array(9),
    // (round seven: smarter hunters, breeding grounds the game's maker's way, herds and the hunted)
    huntsNight: 0, killsNight: 0, memGoals: 0, memSpots: 0, ambushes: 0, ambushHunts: 0, ambushKills: 0, keptHunting: 0, matingsOnWay: 0,
    movedOff: 0, wanderedAway: 0, spacing: 0, spacingN: 0, smallDays: 0, nearArmed: 0, alarm: 0, alarmN: 0,
    sureMeat: 0, toMother: 0, between: 0, frontBlows: 0, sideBlows: 0, flanks: 0, waterGoals: 0, herdGoals: 0,
    // (round eight: males that set off for their breeding ground; mothers that stood at their young one's side, and hunters that
    // had to go round one)
    toGroundM: 0, stoodBy: 0, blocked: 0, ranOff: 0, stoodWith: 0,
    // (round two: males that went to a ready female's call; grown females that died, and their young that grew up in their lives)
    maleToCall: 0, roused: 0, dodged: 0, shoves: 0, femDied: 0, femRaised: 0, femDiedBorn: 0, femRaisedBorn: 0,
    // (round three: contests settled, over ground or over a female, at the show or come to blows)
    groundShow: 0, groundBlows: 0, mateShow: 0, mateBlows: 0,
    // (round four: hunts of a lone plant eater many times its weight that stands and fights (a grown three-horn for a raptor pack),
    // begun, and those that brought it down; carcasses gone bad before they were eaten up, and their meat in kg)
    bigHunts: 0, bigKills: 0, rotted: 0, rottedKg: 0, meatMade: 0,
    // (round five: deaths of the very old, in their failing days ("The very old fail"): of old age, to a hunter, of anything else)
    veryOld: new Int32Array(3),
    // (round six: how far grown animals roam: straight from one day's look to the next, the same after a look that found it under
    // half full, how far from its home ground; and for hunters, how often a plant eater, a very old one, was near at the look)
    roamDay: 0, roamN: 0, roamHungry: 0, roamHungryN: 0, roamHome: 0, homeN: 0, nearPrey: 0, nearOld: 0, nearN: 0,
    // (round eight, the first new kind: kg of meat eaten (all of it, and from carcasses not of its own kind's kills), kg eaten of this
    // kind's own bodies by anything, eggs it broke into and kg of egg eaten, and its own eggs broken into by raiders)
    meatKg: 0, carrionKg: 0, meatEatenKg: 0, eggsRaided: 0, eggKg: 0, eggsLost: 0,
    // (round nine, the next new kinds: kg of plants it ate from each layer (low, shrubs, high leaves), and blows struck tail first)
    plantKg: new Float64Array(3), tailBlows: 0,
    // (round ten: bodies lying about)
    bodies: 0, bodyLooks: 0, toCover: 0, layLow: 0, lostHidden: 0, bodyFirst: 0, hardPassed: 0, backedOff: 0,
    // (round twelve: food burned walking, grown animals' walking)
    walkE: 0, movedG: 0, daysG: 0, gaveWay: 0,
    // (round thirteen, the sea and the land: food from fish of the sea; land animals taken in the sea, and taken by this sea hunter; a
    // turtle's nests on the beach and their eggs; turtle eggs this egg eater dug up; hatchlings that set off down the sand, reached the sea,
    // were taken on the sand; and those this land hunter took)
    seaFishFood: 0, takenBySea: 0, tookLand: 0, beachNests: 0, beachEggs: 0, turtleEggs: 0, ranToSea: 0, reachedSea: 0, takenAshore: 0, tookAshore: 0,
    crossMatings: 0,
    // (round eighteen: full hunters that went to lie up; small kinds that set off away from raptors, that left where their family was
    // killed, that moved off from a crowd of their kind)
    lieUps: 0, slipAway: 0, leftFamily: 0, spreadOff: 0,
    leftBody: 0, waryOff: 0,   // (round nineteen)
    // (round twenty: lone raptors that set off to find their own, and that were taken into a pack; alarms given; starving tries at a herd's edge)
    joinGo: 0, joined: 0, alarms: 0, edgeTries: 0,
    // (round twenty-one: lone males taken into a pack; starving raptors that set off for the last herd they saw with young)
    joinedM: 0, herdGo: 0, dareLeft: 0, herdFollow: 0, groupUp: 0, pairUp: 0,
    stuckDay: 0,   // (round twenty-four: the stuck-animal alarm, behaviour.js stuckWatch)
    // (round twenty-six, raptor packs: see the columns)
    fledBack: 0, shows: 0, showsWon: 0, showsLost: 0, showStruck: 0, gaveToPack: 0, rapHides: 0, leftTwo: 0, gathers: 0, gatherHeard: 0, gatherJoined: 0, gatherStarted: 0, gatherEnded: 0, gatherGaveUp: 0, drives: 0, cutOuts: 0, driveKills: 0,
    byWater: 0, wadedIn: 0, tooDeep: 0 };   // (round twenty-seven)
}

// ---- the columns, in order, each with what it means in plain words ----
export function logColumns(kinds) {
  const C = [['year', 'The year that has just ended (a year is 20 days).'], ['kind', 'Which kind of animal this row is about (every species that split off from it is counted with it).'],
    ['n', 'How many were alive at the end of the year.'], ['young', 'Of those, how many were still growing.'], ['grown', 'How many were grown and not yet old.'], ['old', 'How many were in the last quarter of their lifespan.'],
    ['eggs', 'Eggs laid in the year.'], ['hatched', 'Eggs that hatched in the year.']];
  for (let c = 0; c < 9; c++) for (let b = 0; b < 3; b++) C.push(['died_' + CAUSE_KEYS[c] + '_' + BANDS[b], 'Deaths in the year from ' + CAUSE_WORDS[c] + ', among the ' + BANDS[b] + '.']);
  C.push(['hunts', 'Hunts begun in the year.']);
  for (let e = 0; e < 5; e++) C.push(['hunts_' + END_KEYS[e], 'Hunts that ' + END_WORDS[e] + '.']);
  for (let h = 0; h < 6; h++) C.push(['hungry_' + HUNGRY_KEYS[h], 'Of the times a grown hunter with reserves under 60% took stock, the share when ' + HUNGRY_WORDS[h] + '.']);
  // (round four: the old counted apart from the grown: an animal in the last quarter of its life)
  for (const k of kinds) for (const age of ['young', 'grown', 'old']) C.push(['killed_' + SPECIES[k].id + '_' + age, 'Kills in the year of ' + age + ' ' + SPECIES[k].name + 's' + (age === 'grown' ? ' (grown and not yet old; before round four the old were counted here too).' : age === 'old' ? ' (in the last quarter of their lives; round four).' : '.')]);
  C.push(['food_got', 'Food taken in over the year, as a share of what the bodies burn at rest (1 = just enough to lie still; growing and moving need more).'],
    ['meat_own_kills', 'Food from the kills of its own kind, on the same measure.'], ['meat_carcasses', 'Food from other carcasses, on the same measure.'],
    ['going_hungry', 'Share of animal-days spent with reserves under 30% of full.'], ['days_since_drink', 'On an average day, how many days since the animal last drank at water.'],
    ['plants_map_low', 'Low plants left over the whole map, out of 100, averaged over the year.'], ['plants_map_shrub', 'Shrubs left over the whole map, out of 100.'],
    ['plants_here_low', 'Low plants left in the cells where these animals actually stood, out of 100.'], ['plants_here_shrub', 'Shrubs left in the cells where they stood, out of 100.'],
    ['water_distance', 'Average distance to the nearest water, in map units (the map is 3,200 by 2,000).'], ['moved_a_day', 'How far an average animal moved in a day, in map units.'],
    ['starving_patch_here', 'For plant eaters going hungry (reserves under 30%): how full the patch they stood on was, out of 100, counting the plants they can eat (a patch is three cells by three).'],
    ['starving_best_patch_look', 'For the same animals: how full the fullest patch was within the distance they look for better feeding, out of 100.'],
    ['starving_best_patch_walk', 'For the same animals: how full the fullest patch was within a day\'s walk, out of 100.'],
    ['matings', 'Matings in the year.'], ['wait_to_mate', 'For the females that mated in the year: how many days from first being fed and ready to mating.'],
    ['ready_no_male', 'Of the times a grown female was fed and ready to breed, the share when no grown male was within reach of her senses.'],
    ['ready_blocked', 'Of those same times, the share when another nest of her kind lay too near, so she would not start a clutch (the territory rule; hunters that hold ground only).'],
    ['nests_at_once', 'How many nests of this kind lay on the map at once, averaged over the year.'],
    ['herd_size', 'How many of its own kind an average animal had within herding reach.'],
    ['set_offs', 'Times in the year an animal with at least four herd mates round it set off for new ground (a far patch, a place it remembered, or striking out).'],
    ['followed', 'Times in the year a herd mate went with one that had set off (the rest of the herd stayed: a herd splitting).'],
    ['grown_females', 'Grown females alive at the end of the year.'], ['clutches', 'Clutches laid in the year: about how many females bred (one clutch a year at most).'],
    ['grew_up', 'Young that grew up in the year. Over a run, this against "hatched" is the share of hatchlings that grow up.']);
  for (let b = 0; b < YBANDS.length; b++) for (let s = 0; s < YSOURCES.length; s++) C.push(['young_food_' + YBANDS[b] + '_' + YSOURCES[s], 'For the young ' + YBAND_WORDS[b] + ': food ' + YSOURCE_WORDS[s] + ', as a share of what their bodies burn at rest.']);
  C.push(['contests', 'Contests begun in the year between two males of this kind, over a ground or over a female (before round four: any two grown animals of this kind over a home range).'], ['contests_ended_at_show', 'Contests that ended at the show: the weaker gave way before a blow was struck.'],
    ['contests_fought', 'Contests that came to blows.'], ['grown_males_died_of_contests', 'Grown males that died in the year of a contest: killed in it, or bled to death or died of an infected wound within four days of it.'],
    ['grounds_held', 'Males holding a ground at the end of the year.'], ['females_in_a_ground', 'Grown females at the end of the year that had settled in a male\'s ground (his group).'],
    ['males_without_ground', 'Grown males of a kind that holds ground, holding none, at the end of the year.'], ['males_paired', 'Of those and of the holders, the grown males paired with another male at the end of the year.']);
  for (let c = 0; c < CALL_KEYS.length; c++) C.push(['calls_' + CALL_KEYS[c], 'Calls in the year ' + CALL_WORDS[c] + '.']);
  C.push(['females_went_to_call', 'Times a ready female with no male in reach set off toward a male\'s call.'], ['hunters_went_to_call', 'Times a hungry hunter with nothing in reach set off toward another kind\'s call.'],
    ['herds', 'Groups of three or more of this kind (animals within ' + LINK + ' map units of one another, or of one another\'s neighbours), on an average look (every two days).'],
    ['herd_average_size', 'How many to a group of three or more, on average.'], ['herd_biggest', 'The biggest group seen in the year.'],
    ['herd_splits', 'Groups of six or more that parted in two (each part three or more, and a quarter of the group or more) and stayed apart for two days or more.'],
    ['herd_split_size', 'How big those groups were before they parted, on average.'], ['herd_joins', 'Times two groups that had been apart came together into one.']);
  C.push(['carcass_trips', 'Trips grown hunters made to carcasses that ended in the year (a trip ends when it turns to anything else).'],
    ['carcass_trips_fed', 'Of those trips, the ones on which it got any food at all.'], ['carcass_trips_left', 'Trips to carcasses a grown hunter left for a hunt before it had eaten (not counted in its tally, nor in the trips above).'],
    ['carcass_trip_pay', 'How those trips paid, on average: 1 = each filled half its hunger or more after the walk, 0 = nothing (scraps, gone, or driven off).'],
    ['carcass_pay_tally', 'The average grown hunter\'s own tally of how its carcass trips have paid, at the end of the year (1 = in full; it starts at 1).'],
    ['hunts_over_carcass', 'Hunts begun by a hunter that had a carcass in reach and left it for the hunt (hunger driving it, or its carcass trips having paid badly).'],
    ['hunts_begun_hungry', 'Hunts begun in the year by a grown hunter with its reserves under half full.'],
    ['drove_off_kill', 'Times a hunter of this kind drove a smaller hunter of another kind off a carcass.'], ['driven_off_kill', 'Times a hunter of this kind was driven off a carcass by a bigger hunter of another kind.'],
    ['young_joined_hunts', 'Times a young one (still growing) joined a hunt: called in by its pack, or going with its mother.'],
    ['pack_males', 'Grown males living in the ground they were born in under another male (packs like wolves).']);
  C.push(['walkby_died_young', 'Young killed in the year by an animal of another kind when neither was hunting (a WALK-BY death: the striker was not after it, it was not on a hunt, and neither had been on one in the last 20 steps, so a parent killed fighting off a hunter after its young is not counted; killed by the blow, or bleeding or infected within four days of it).'],
    ['walkby_died_grown', 'Grown animals that died a walk-by death in the year.'],
    ['walkby_at_food', 'Of the walk-by deaths, those struck while feeding or on the way to food.'], ['walkby_at_water', 'Of the walk-by deaths, those struck while drinking or on the way to water.'],
    ['walkby_standing', 'Of the walk-by deaths, those struck while it was itself standing its ground against something.'], ['walkby_other', 'Of the walk-by deaths, those struck while doing anything else (following its mother, resting, wandering...).']);
  for (const k of kinds) C.push(['walkby_by_' + SPECIES[k].id, 'Walk-by deaths in the year from a blow by a ' + SPECIES[k].name + '.']);
  C.push(['avoided_carcass', 'Times an animal passed over the carcass it would have gone to because of a danger by it, and went for another or other food (Weigh danger before setting out).'],
    ['avoided_water', 'Times a thirsty animal went to other water because of a danger at the nearest.'], ['waited_for_water', 'Times a thirsty animal waited because of a danger at the water, with no safer water in reach.'],
    ['kept_clear', 'Times an animal moved off from a danger that was not after it, having found itself too close (Danger whatever it is doing).'],
    ['warnings', 'Times an animal standing its ground began a show to warn something off (Warn before striking).'], ['warnings_struck', 'Of those, the times it went on to strike because the other kept coming at it, struck it, or hunted its young or herd.'],
    ['takedowns_weighed', 'Times a pack of three or more weighed taking down a big hunter on its own (A pack may take down a big hunter).'], ['takedowns_declined', 'Of those, the times it judged the cost too high and let it be.'],
    ['takedowns', 'Takedowns of a big hunter a pack set out on.'], ['takedown_kills', 'Big hunters killed in a takedown.'], ['takedown_lost', 'Pack mates of this kind killed by the big hunter during a takedown.'],
    ['went_to_breeding_ground', 'Times an animal set off for its kind\'s breeding ground (Breeding grounds).'],
    ['ready_no_male_at_ground', 'Of the times a fed and ready female at her kind\'s breeding ground took stock, the share when no grown male was in reach of her senses.'],
    ['matings_at_ground', 'Matings at the breeding ground.'], ['nests_at_ground', 'Clutches laid at the breeding ground.'],
    ['spared', 'Deaths the balancing hand "Fewer means less death" spared in the year (all causes).'], ['spared_hunter', 'Of those, animals a hunter would have killed.'], ['spared_hunger', 'Of those, animals that would have starved.']);
  C.push(['hunts_at_night', 'Hunts begun in the year at night (round seven).'], ['kills_at_night', 'Kills made in the year at night.'],
    ['hunt_memory_trips', 'Times a hunter with nothing in sight set out for ground it chose from its memory (Hunters remember).'], ['hunt_memory_to_prey', 'Of those, the times it went to a place where it had seen prey.'],
    ['ambushes', 'Times a hunter lay in wait by the water (Waiting in ambush).'], ['ambush_hunts', 'Hunts sprung from an ambush.'], ['ambush_kills', 'Of those, the ones that ended in a kill.'],
    ['hunts_kept_through_tiredness', 'Times a hunter on a hunt kept on although tiredness would have made it lie down (Finish the hunt before sleeping).'],
    ['matings_on_the_way', 'Matings on the way to the breeding ground (Grounds only if no mate).'],
    ['moved_off_after_kill', 'Times an animal moved off after one of its herd was killed by a hunter (The herd moves off after a kill).'],
    ['wandered_away', 'Times a plant eater moving to new feeding chose ground away from where it had seen a hunter (Wander away from the hunters).'],
    ['herd_spacing', 'For animals with herd mates in reach: how far off the nearest herd mate was, on average, in map units (Herds bunch up or spread out: smaller is tighter).'],
    ['near_armed_herd', 'For grown plant eaters under a tonne: the share of days it stood within 60 of a big armed herd animal of another kind, a three-horn (Keep near the three-horns).'],
    ['alarm', 'A plant eater\'s alarm, on average (0 calm, 1 alarmed; it rises when it sees hunters or a kill, and fades over a few calm days).'],
    ['sure_meat', 'Times a hunter took a carcass with no danger by it over a hunt that was less likely to pay (Sure meat first).'], ['young_ran_to_mother', 'Times a young plant eater that saw a hunter ran to its mother or the middle of its herd (Young stay with the herd).'],
    ['mother_between', 'Times a mother put herself between a hunter and her young.'], ['blows_on_guarded_front', 'Blows this kind struck on the guarded front of a three-horn or dome-head (Blows by angle).'],
    ['blows_from_side', 'Blows this kind struck from the side or behind (Blows by angle).'], ['flanking_moves', 'Times a pack mate circled to the prey\'s side (Packs attack from the sides).'],
    ['to_water_hole', 'Times a hunter set out for a water hole it had not been to lately (Head for water holes and herd grounds).'], ['to_herd_ground', 'Times a hunter set out for ground where it smelt the herds had been.']);
  C.push(['males_to_breeding_ground', 'Of the times an animal set off for its breeding ground, those by a male (round eight).'],
    ['mothers_stood_by_young', 'Times a mother stood at her young one\'s side facing a hunter (Mothers stand at the young one\'s side).'],
    ['blocked_by_mother', 'Steps a hunter of this kind had to go round, or deal with, a mother standing guard over the young one it was after.'],
    ['mothers_ran_no_chance', 'Times a mother sized up a hunter after her young, saw no chance, and ran (Mothers size up the hunter).'], ['stood_with_mother', 'Times a herd mate stood with a mother of its herd against a hunter.']);
  C.push(['males_went_to_call', 'Times a grown male set off toward the call of a female of his kind ready to breed (round two).'], ['blows_dodged', 'Blows from a bigger animal that this kind stepped out of while going for it (Raptors dodge).'], ['bodies_met', 'Pieces of a walk in which a body of this kind met another body and slid past it or shoved it (Bodies take up room).'], ['roused_from_sleep', 'Times a sleeper was woken by a hunter\'s charge or a blow, on itself or a herd mate near it (Woken in the dark).'],
    ['females_died_grown', 'Grown females that died in the year (round two).'], ['their_young_grown', 'Young those females raised to grown in their lives: over a run, this against the one before is each female\'s young against the 2 she needs to replace herself and a mate.'],
    ['females_died_hatched_in_run', 'Of the grown females that died, those that hatched in the run (the run\'s first animals start part way through their lives).'], ['their_young_grown_hatched_in_run', 'Young those raised to grown.']);
  // (round three, the game's maker: "The goal is to make it so there is activity like hunting and fighting over territory and mates,
  // but keep the balance": the action, each a day of the game for the whole kind)
  C.push(['a_day_hunts', 'THE ACTION (round three), a day of the game, for the whole kind: hunts begun.'], ['a_day_hunt_kills', 'Hunts that ended in a kill, a day.'],
    ['a_day_ground_won_at_show', 'Contests over ground (a male driving another off his ground, or challenging a holder for it) that the weaker gave up at the show, before a blow, a day.'],
    ['a_day_ground_won_by_fighting', 'Contests over ground that came to blows, a day.'],
    ['a_day_mate_won_at_show', 'Contests over a female (a male challenging another a ready female is going to) settled at the show, a day.'],
    ['a_day_mate_won_by_fighting', 'Contests over a female that came to blows, a day.']);
  for (let c = 0; c < 8; c++) C.push(['a_day_deaths_' + CAUSE_KEYS[c], 'Deaths from ' + CAUSE_WORDS[c] + ', young, grown and old together, a day.']);
  // (round four, the game's maker: "They should hunt the old also" and "if its the only dino to eat then they can hunt it")
  C.push(['a_day_kills_of_young', 'THE HUNTING (round four), a day, for the whole kind: kills it made of young animals (still growing).'], ['a_day_kills_of_grown', 'Kills it made of grown animals not yet old, a day.'],
    ['a_day_kills_of_old', 'Kills it made of old animals (in the last quarter of their lives), a day.'],
    ['own_kill_share', 'The share of the meat it ate that came from kills of its own kind, the rest from carcasses of animals that died otherwise or were killed by others (0 to 1).'],
    ['a_day_big_hunts', 'Hunts begun of a lone plant eater many times its weight that stands and fights (for a raptor pack, a grown three-horn), a day.'], ['a_day_big_kills', 'Of those, the ones that brought it down, a day.'],
    ['a_day_carcasses_rotted', 'Carcasses of this kind that went bad before they were eaten up, a day.'], ['rotted_share', 'Of the meat on the carcasses of this kind, the share that went bad uneaten (0 to 1).']);
  // (round five, the game's maker: "The very old seldom die of old age, because the hunters get them first")
  C.push(['very_old_died_old_age', 'THE VERY OLD (round five, with "The very old fail" on): deaths in the year of animals of this kind in their failing days, of old age (their time ran out).'],
    ['very_old_died_hunter', 'Of those deaths, the ones caught by a hunter.'], ['very_old_died_other', 'Of those deaths, the ones from anything else (hunger, thirst, a fight, sickness, wounds).']);
  // (round six, the game's maker: "I am hoping that the hungry hunters roaming will be a result once we get the balance right")
  C.push(['roam_day', 'HOW FAR THEY ROAM (round six): metres in a straight line between one day\'s look and the next, grown animals, on average.'],
    ['roam_day_hungry', 'The same, for days that began under half full (0 if none).'], ['roam_home', 'Metres from its home ground (where it has lived lately) at the day\'s look, grown animals.'],
    ['near_prey_share', 'Hunters: the share of their days\' looks with a plant eater within 300 m (0 to 1).'], ['near_very_old_share', 'Hunters: the share of their days\' looks with a very old plant eater, in its failing days, within 500 m (0 to 1).']);
  for (let c = 0; c < 9; c++) for (let b = 0; b < 3; b++) C.push(['young_died_' + CAUSE_KEYS[c] + '_' + YBANDS[b], 'Young that died in the year of ' + CAUSE_WORDS[c] + ' ' + YBAND_WORDS[b] + '.']);
  for (const t of TRAITS) C.push(['avg_' + t[0], 'Average ' + t[1] + ' (0 to 1) among those alive at the end of the year.']);
  for (const t of TRAITS) C.push(['spread_' + t[0], 'Spread of ' + t[1] + ' (most animals fall within this much of the average).']);
  C.push(['a_day_meat_eaten_kg', 'THE MEAT AND THE EGGS (round eight), a day, for the whole kind: kg of meat it ate, at its own kills and at carcasses.'],
    ['a_day_carrion_eaten_kg', 'Of that, kg from carcasses that were not its own kind\'s kills (animals that died otherwise, or were killed by others).'],
    ['a_day_meat_made_kg', 'Kg of meat on the bodies of this kind that died, a day.'], ['a_day_its_meat_eaten_kg', 'Kg of the meat on this kind\'s bodies that anything ate, a day.'],
    ['a_day_eggs_raided', 'Eggs of other kinds it broke into, a day.'], ['a_day_egg_kg_eaten', 'Kg of egg it ate, a day.'], ['a_day_eggs_lost_to_raiders', 'Eggs of this kind that raiders broke into, a day.']);
  C.push(['a_day_low_plants_kg', 'THE PLANTS SHARED OUT (round nine), a day, for the whole kind: kg of low plants it ate (fresh weight, before digestion).'],
    ['a_day_shrubs_kg', 'Kg of shrubs it ate, a day.'], ['a_day_high_leaves_kg', 'Kg of high leaves it ate, a day.'],
    ['a_day_tail_blows', 'Blows it struck tail first, a day (a club or tail spikes: Tail weapons strike behind).']);
  C.push(['bodies_lying', 'BODIES (round ten): how many bodies of this kind lie about on the island at a time, with a tenth or more of their meat still on them (the average of ten looks a day).'],
    ['a_day_ran_to_cover', 'HIDING (round ten), a day: times one of this kind ran for cover from a hunter ("Run for cover").'], ['a_day_lay_low', 'Times one of this kind lay low in cover from a hunter, a day.'],
    ['a_day_lost_hidden', 'Hunters: times a hunter lost the one it was after because it lay low in cover, a day.'],
    ['a_day_body_before_hunt', 'Hunters: times a hunter went to a body rather than hunt, by "Free meat first" (it would have hunted), a day.'],
    ['a_day_hard_passed', 'Hunters: times a hunter passed over hard prey it would have chosen, for easier prey ("Hard prey last"), a day.'],
    ['a_day_backed_off', 'Hunters: times a hunter backed off from the one it was after when that stood its ground, a day.']);
  C.push(['walk_food', 'WALKING (round twelve): food burned walking and running over the year, as a share of what the bodies burn at rest (on the measure of food_got: 0.25 = walking cost a quarter as much again as lying still).'],
    ['a_day_gave_way', 'Hunters: times one of this kind gave way to a stronger hunter of another kind rather than stand its ground or warn it off ("Give way to a stronger hunter"), a day.'],
    ['walked_a_day_grown', 'Metres on the map a grown animal walked or ran in a day, on average. The day clock runs a day in 30 minutes, so each metre on the map stands for 48 metres of a real day\'s walking.']);
  C.push(['sea_fish_food', 'THE SEA AND THE LAND (round thirteen): food from fish caught in the sea (wading or skimming), on the measure of food_got.'],
    ['a_day_taken_by_sea', 'Land animals of this kind killed in the sea by a mosasaur or a shark, a day.'], ['a_day_took_land', 'Sea hunters: land animals this kind killed in the sea, a day.'],
    ['beach_nests', 'Turtles: nests dug on the beach in the year.'], ['beach_eggs', 'Turtles: eggs laid in nests on the beach in the year.'],
    ['turtle_eggs_dug', 'Egg eaters: turtle eggs this kind dug up and broke into in the year.'],
    ['hatch_ran', 'Turtles: hatchlings that set off from their nest down the sand to the sea in the year.'], ['hatch_reached', 'Turtles: hatchlings that reached the sea in the year.'],
    ['taken_ashore', 'Turtles: of this kind, killed by a land hunter on the sand in the year.'], ['took_ashore', 'Land hunters: turtles (hatchlings or others) this kind killed on the sand in the year.']);
  // (round fourteen: the species inside a kind, in the order species.js lists them (Raptor: Deinonychus, Coelophysis; Duck-bill:
  // Parasaurolophus, Corythosaurus, Edmontosaurus, Ouranosaurus; ...); a kind of one species has it all in sp1)
  for (let i = 0; i < 4; i++) C.push(['sp' + (i + 1), 'SPECIES INSIDE A KIND (round fourteen): how many of its ' + ['first', 'second', 'third', 'fourth'][i] + ' species (in the order the Species window lists them) were alive at the end of the year.']);
  C.push(['cross_matings', 'Matings in the year between two different species of this kind (with "Species keep to their own" on, always 0).']);
  C.push(['a_day_lay_up', 'RESTING AND GETTING AWAY (round eighteen), a day: times a full hunter of this kind went to lie up ("Full hunters lie up").'],
    ['a_day_slipped_away', 'Small kinds: times one set off for ground well away from raptors it saw ("Small kinds get farther away"), a day.'],
    ['a_day_left_family', 'Small kinds: times one left for good where raptors had killed one of its family ("Small kinds leave where family was killed"), a day.'],
    ['a_day_spread_off', 'Small kinds: times one moved off from a crowd of its kind to keep to its pair or three ("Small kinds live in pairs and threes"), a day.']);
  C.push(['a_day_left_body', 'ROUND NINETEEN, a day: times a full hunter of this kind walked off from the body it ate from ("Full hunters leave the body").']);
  C.push(['a_day_wary_off', 'ROUND NINETEEN, a day: times one of this kind set off away from hunters it noticed far off ("Duck-bills wary of hunters", "Fishers wary of hunters").']);
  C.push(['a_day_join_go', 'ROUND TWENTY, a day: times a lone raptor set off to find others of its kind ("Raptors seek their own").']);
  C.push(['a_day_joined', 'ROUND TWENTY, a day: lone raptors taken into a pack living in a ground ("Raptors seek their own").']);
  C.push(['a_day_alarms', 'ROUND TWENTY, a day: alarms given by one of this kind that noticed a hunter ("Duck-bills raise the alarm").']);
  C.push(['a_day_edge_tries', 'ROUND TWENTY, a day: hunts a starving raptor began on a young or weak big plant eater ("Starving raptors try the young at a herd\'s edge").']);
  C.push(['a_day_males_joined', 'ROUND TWENTY-ONE, a day: lone grown males taken into a pack living in a ground ("A pack takes in a lone male too").']);
  C.push(['a_day_herd_walks', 'ROUND TWENTY-ONE, a day: times a starving raptor set off for the last herd it saw with a young or weak one ("Starving raptors go to the last herd with young").']);
  C.push(['stuck_day', 'ROUND TWENTY-FOUR, an alarm, 0 when all is well: animals of this kind that stood a whole day within 5 m of one spot in the year while, most of that day, they were set on going somewhere 10 m or more away.']);
  // (round twenty-six, raptor packs: counts in the year, of the kind that did it)
  C.push(['fled_back', 'Times a raptor that ran from a bigger hunter set off straight back to its pack (A raptor that ran goes back to its pack).'],
    ['pack_shows', 'Times a raptor pack began a show at a bigger hunter at a body (A pack makes a show at a fed mid hunter).'], ['pack_shows_won', 'Of the shows, the times the hunter gave way and left the body to the pack.'],
    ['pack_shows_lost', 'Of the shows, the times the hunter turned on the pack instead.'], ['struck_in_shows', 'Blows a hunter that turned on a showing pack struck on its raptors.'],
    ['gave_way_to_pack', 'Times an animal of this kind gave way to a raptor pack\'s show and left its body.'],
    ['raptor_hides', 'Times a raptor running from a bigger hunter went into cover and lay still (A raptor that runs hides in cover).'],
    ['left_with_sibling', 'Times a young raptor leaving its pack took a brother or sister with it (A young raptor leaves with a brother or sister).'],
    ['gathers', 'Times a raptor that saw prey too big for it alone stood and called its pack to gather (The pack gathers before it starts).'], ['gather_heard', 'Pack mates that heard such a call and were free to come.'],
    ['gather_joined', 'Pack mates that came and stood with the one that called.'], ['gather_started', 'Gathers that ended in the hunt starting.'], ['gather_ended', 'Gathers that ended any other way (the prey gone from sight, or something more pressing).'],
    ['gather_gave_up', 'Gathers given up because they took too long.'], ['herd_drives', 'Times one raptor of a pack, from the far side of a herd, ran at it so it ran toward its pack (A pack cuts one out of a herd).'],
    ['cut_out', 'Times a pack mate, once the herd ran, turned to one that fell behind or ran apart from its herd.'], ['drive_kills', 'Kills made by raptors on a hunt where one of them drove the herd.'],
    ['by_water', 'Times a young fisher that had strayed from the water set off back to it.'], ['waded_in', 'Times a young fisher hunted by a land hunter ran for the water and waded in.'], ['too_deep', 'Hunts this kind gave up because the young fisher it was after stood in water too deep for it.']);
  return C;
}

// ---- the year's row for every starting kind ----
const r3 = (v) => Math.round(v * 1000) / 1000;
export function logYear(sim) {
  const L = sim.log, kinds = L.kinds, year = Math.round((sim.tick + 1) / TPY);
  const stats = new Map(); for (const k of kinds) stats.set(k, { n: 0, young: 0, grown: 0, old: 0, females: 0, inGround: 0, grounds: 0, landless: 0, paired: 0, pay: 0, payN: 0, pack: 0, m: new Float64Array(NT), s: new Float64Array(NT), sp: [0, 0, 0, 0] });
  for (const a of (sim.sea ? sim.animals.concat(sim.sea.animals) : sim.animals)) { const st = stats.get(a.k); if (!st) continue; st.n++; st.sp[(a.form | 0) & 3]++; if (a.grow < 1) st.young++; else if (sim.tick - a.born > 0.75 * a.lifeSteps) st.old++; else st.grown++; for (let i = 0; i < NT; i++) { st.m[i] += a.g[i]; st.s[i] += a.g[i] * a.g[i]; }
    if (a.grow >= 1) { if (a.sex === 1) { st.females++; if (a.grp !== null) st.inGround++; } else { if (a.ground !== null) st.grounds++; else if (a.landless) st.landless++; if (a.partner !== null && a.partner.alive) st.paired++; if (a.ground === null && a.grp !== null && (a.eats & 64) !== 0) st.pack++; }
      if ((a.eats & 64) !== 0) { st.pay += a.carcPay; st.payN++; } } }
  const mapLow = sim.mapDays ? sim.mapLow / sim.mapDays * 100 : 0, mapShrub = sim.mapDays ? sim.mapShrub / sim.mapDays * 100 : 0;
  for (const k of kinds) {
    const Y = sim.tally[k], st = stats.get(k), row = [year, SPECIES[k].id, st.n, st.young, st.grown, st.old, Y.eggs, Y.hatched];
    for (let i = 0; i < 27; i++) row.push(Y.deaths[i]);
    row.push(Y.hunts); for (let e = 0; e < 5; e++) row.push(Y.ends[e]);
    let ht = 0; for (let h = 0; h < 6; h++) ht += Y.hungry[h]; for (let h = 0; h < 6; h++) row.push(ht ? r3(Y.hungry[h] / ht) : 0);
    for (const p of kinds) { row.push(Y.killsBy[p * 3], Y.killsBy[p * 3 + 1], Y.killsBy[p * 3 + 2]); }
    const d = Y.days || 1, need = Y.need || 1;
    row.push(r3(Y.food / need), r3(Y.meatOwn / need), r3(Y.meatCarrion / need), r3(Y.hungryDays / d), r3(Y.sinceDrink / d), r3(mapLow), r3(mapShrub), r3(Y.lowHere / d * 100), r3(Y.shrubHere / d * 100), r3(Y.waterD / d), r3(Y.moved / d),
      Y.starving ? r3(Y.patchHere / Y.starving * 100) : 0, Y.starving ? r3(Y.patchLook / Y.starving * 100) : 0, Y.starving ? r3(Y.patchWalk / Y.starving * 100) : 0,
      Y.matings, Y.matings ? r3(Y.waited / Y.matings) : 0, Y.ready ? r3(Y.readyNoMale / Y.ready) : 0, Y.ready ? r3(Y.readyBlocked / Y.ready) : 0, sim.mapDays ? r3(Y.nestDays / sim.mapDays) : 0, r3(Y.herdSum / d), Y.setOffs, Y.follows,
      st.females, Y.clutches, Y.grewUp);
    for (let b = 0; b < YBANDS.length; b++) for (let s = 0; s < YSOURCES.length; s++) row.push(Y.yNeed[b] > 0 ? r3(Y.yFood[b * YSOURCES.length + s] / Y.yNeed[b]) : 0);
    row.push(Y.contests, Y.contestsShown, Y.contestsFought, Y.contestDeaths, st.grounds, st.inGround, st.landless, st.paired);
    for (let c = 0; c < CALL_KEYS.length; c++) row.push(Y.calls[c]);
    row.push(Y.wentToCall, Y.huntersToCall, Y.looks ? r3(Y.herdLooks / Y.looks) : 0, Y.herdLooks ? r3(Y.herdSizeSum / Y.herdLooks) : 0, Y.herdBiggest, Y.herdSplits, Y.herdSplits ? r3(Y.herdSplitSize / Y.herdSplits) : 0, Y.herdJoins);
    row.push(Y.trips, Y.tripsFed, Y.tripsLeft, Y.trips ? r3(Y.tripPay / Y.trips) : 0, st.payN ? r3(st.pay / st.payN) : 0, Y.huntsOver, Y.huntsHungry, Y.droveOff, Y.drivenOff, Y.youngJoined, st.pack);
    row.push(Y.walkBy[0], Y.walkBy[1], Y.walkWhat[0], Y.walkWhat[1], Y.walkWhat[2], Y.walkWhat[3]); for (const p of kinds) row.push(Y.walkByFrom[p]);
    row.push(Y.avoidCarc, Y.avoidWater, Y.waitWater, Y.keepClear, Y.warnings, Y.warnStruck, Y.tdWeighed, Y.tdDeclined, Y.takedowns, Y.tdKills, Y.tdLost);
    row.push(Y.toGround, Y.readyAtGround ? r3(Y.readyNoMaleAtGround / Y.readyAtGround) : 0, Y.matingsAtGround, Y.nestsAtGround);
    row.push(Y.spared.reduce((s, v) => s + v, 0), Y.spared[3], Y.spared[1]);
    row.push(Y.huntsNight, Y.killsNight, Y.memGoals, Y.memSpots, Y.ambushes, Y.ambushHunts, Y.ambushKills, Y.keptHunting, Y.matingsOnWay, Y.movedOff, Y.wanderedAway,
      Y.spacingN ? r3(Y.spacing / Y.spacingN) : 0, Y.smallDays ? r3(Y.nearArmed / Y.smallDays) : 0, Y.alarmN ? r3(Y.alarm / Y.alarmN) : 0,
      Y.sureMeat, Y.toMother, Y.between, Y.frontBlows, Y.sideBlows, Y.flanks, Y.waterGoals, Y.herdGoals);
    row.push(Y.toGroundM, Y.stoodBy, Y.blocked, Y.ranOff, Y.stoodWith);
    row.push(Y.maleToCall, Y.dodged, Y.shoves, Y.roused, Y.femDied, Y.femRaised, Y.femDiedBorn, Y.femRaisedBorn);
    { const per = TPY / TPD; row.push(r3(Y.hunts / per), r3(Y.ends[END_KILL] / per), r3(Y.groundShow / per), r3(Y.groundBlows / per), r3(Y.mateShow / per), r3(Y.mateBlows / per));
      for (let c = 0; c < 8; c++) row.push(r3((Y.deaths[c * 3] + Y.deaths[c * 3 + 1] + Y.deaths[c * 3 + 2]) / per));
      let kb = [0, 0, 0]; for (let p = 0; p < SPECIES.length; p++) for (let b = 0; b < 3; b++) kb[b] += Y.killsBy[p * 3 + b];
      const mt = Y.meatOwn + Y.meatCarrion; row.push(r3(kb[0] / per), r3(kb[1] / per), r3(kb[2] / per), mt > 0 ? r3(Y.meatOwn / mt) : 0, r3(Y.bigHunts / per), r3(Y.bigKills / per), r3(Y.rotted / per), Y.meatMade > 0 ? r3(Y.rottedKg / Y.meatMade) : 0); }
    row.push(Y.veryOld[0], Y.veryOld[1], Y.veryOld[2]);
    row.push(Y.roamN ? r3(Y.roamDay / Y.roamN) : 0, Y.roamHungryN ? r3(Y.roamHungry / Y.roamHungryN) : 0, Y.homeN ? r3(Y.roamHome / Y.homeN) : 0, Y.nearN ? r3(Y.nearPrey / Y.nearN) : 0, Y.nearN ? r3(Y.nearOld / Y.nearN) : 0);
    for (let i = 0; i < 27; i++) row.push(Y.yDeaths[i]);
    for (let i = 0; i < NT; i++) row.push(st.n ? r3(st.m[i] / st.n) : 0);
    for (let i = 0; i < NT; i++) { const m = st.n ? st.m[i] / st.n : 0; row.push(st.n ? r3(Math.sqrt(Math.max(0, st.s[i] / st.n - m * m))) : 0); }
    { const per = TPY / TPD; row.push(r3(Y.meatKg / per), r3(Y.carrionKg / per), r3(Y.meatMade / per), r3(Y.meatEatenKg / per), r3(Y.eggsRaided / per), r3(Y.eggKg / per), r3(Y.eggsLost / per));
      row.push(r3(Y.plantKg[0] / per), r3(Y.plantKg[1] / per), r3(Y.plantKg[2] / per), r3(Y.tailBlows / per)); }
    { const per = TPY / TPD; row.push(Y.bodyLooks ? r3(Y.bodies / Y.bodyLooks) : 0, r3(Y.toCover / per), r3(Y.layLow / per), r3(Y.lostHidden / per), r3(Y.bodyFirst / per), r3(Y.hardPassed / per), r3(Y.backedOff / per)); }
    row.push(r3(Y.walkE / need), r3(Y.gaveWay / (TPY / TPD)), Y.daysG ? r3(Y.movedG / Y.daysG) : 0);
    row.push(r3(Y.seaFishFood / need), r3(Y.takenBySea / (TPY / TPD)), r3(Y.tookLand / (TPY / TPD)), Y.beachNests, Y.beachEggs, Y.turtleEggs, Y.ranToSea, Y.reachedSea, Y.takenAshore, Y.tookAshore);
    row.push(st.sp[0], st.sp[1], st.sp[2], st.sp[3], Y.crossMatings);
    { const per = TPY / TPD; row.push(r3(Y.lieUps / per), r3(Y.slipAway / per), r3(Y.leftFamily / per), r3(Y.spreadOff / per)); }
    { const per = TPY / TPD; row.push(r3(Y.leftBody / per), r3(Y.waryOff / per)); }
    { const per = TPY / TPD; row.push(r3(Y.joinGo / per), r3(Y.joined / per), r3(Y.alarms / per), r3(Y.edgeTries / per)); }
    { const per = TPY / TPD; row.push(r3(Y.joinedM / per), r3(Y.herdGo / per)); }
    row.push(Y.stuckDay);
    row.push(Y.fledBack, Y.shows, Y.showsWon, Y.showsLost, Y.showStruck, Y.gaveToPack, Y.rapHides, Y.leftTwo, Y.gathers, Y.gatherHeard, Y.gatherJoined, Y.gatherStarted, Y.gatherEnded, Y.gatherGaveUp, Y.drives, Y.cutOuts, Y.driveKills, Y.byWater, Y.wadedIn, Y.tooDeep);   // (round twenty-six; the last three twenty-seven)
    L.rows.push(row);
    sim.tally[k] = makeTally();
  }
  sim.mapLow = 0; sim.mapShrub = 0; sim.mapDays = 0;
}

// ---- the log as text: lines that begin with # explain each column, then a header row, then the rows ----
export function logCsv(cols, rows, about) {
  const out = ['# Ecosystem Lab run log. One row a year for each kind.' + (about ? ' ' + about : ''), '# A line that begins with # is an explanation; the first line that does not is the header.'];
  for (const [k, words] of cols) out.push('# ' + k + ': ' + words);
  out.push(cols.map((c) => c[0]).join(','));
  for (const r of rows) out.push(r.join(','));
  return out.join('\n') + '\n';
}
