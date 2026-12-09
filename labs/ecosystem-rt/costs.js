// WHAT EVERYTHING COSTS. The game's maker: "Pretty much every advantage should have realistic disadvantage."
// No trait is free, and no trait has a special case of its own: every cost comes from the few shared rules in this
// file, and every number those rules use sits in ONE table (TABLE, below) that the lab shows and lets him change.
//   - food at rest grows with body weight, slower than weight itself (Kleiber's law: weight to the power 0.75), plus
//     extra for armour, weapons, muscle, brain, gut, immune system, display and a long neck;
//   - food when moving grows with the weight carried and the distance, and steeply near top speed;
//   - top speed is what a body of that weight can do (a real curve: fastest at about 100 kg, slower for giants),
//     scaled by the speed trait, and falls with everything carried: armour, weapons, gut, neck, fat;
//   - growing up takes longer the bigger the adult (weight to the power 0.25) and the bigger the brain;
//   - the eggs of a clutch share one budget, so more eggs means smaller hatchlings;
//   - armour and insulation hold heat in; a thin coat costs food on cold nights;
//   - sharp senses, caution and a keen nose all cost feeding time or brain food.
// Each rule is a small function here, used by the simulation, by the lab's species sheet and by the tests (which show
// each rule failing when its number in the table is switched off).
// THE REAL-TIME LAB'S UNITS (round one). The game's maker: "everything should be modeled on real values so that we can play
// the simulation at real time... If a simulation is sped up then every value should be scaled the same way." So the table
// counts in real units: food in kcal (one of the old lab's food units was about 700 kcal, PLANT_KCAL, so its balance
// carries over), speeds in metres a second, breath and blows in seconds, bites and gulps in kg and litres a real minute.
// Each number says which clock it is on (world.js): SEEN (real seconds), DAY (a day of the day clock) or LIFE (a year).
import { G } from './traits.js?v=2';
import { DAY_SECS, DAYX } from './world.js?v=2';

// (kcal in a kg of fresh plain low plants before digestion: real fresh green plants hold about 1,000 to 1,200 (a quarter dry
// matter at about 4,400 a kg), so a middling gut gets about 550 from a kg, the plan's figure. The old lab's food unit was about 700)
export const PLANT_KCAL = 1100;

// ---- THE TABLE: [key, value, lowest, highest, step, name, description] in groups ----
export const TABLE = [
  { id: 'rest', label: 'Food at rest', tip: 'What a body burns just staying alive, every day, whatever it does.', items: [
    ['restFood', 45, 20, 200, 1, 'Food at rest', 'DAY clock. Kcal a day for a plain animal, for each kg of its weight raised to the power below. Real mammals: 70 (Kleiber\'s law). The happy world (round one\'s defaults, the game\'s maker: "set the dinosaurs up so they are pretty happy and life is good"): 45, dinosaurs as warm-ish bodies between a reptile and a mammal at the low end of the real range, so a tyrant burns about 74,000 kcal (about 42 kg of meat) a day. Turning it up to 70 is a step on the ladder. Everything else is on top of this.'],
    ['restMeat', 0.6, 0.3, 1, 0.05, 'Hunters burn less', 'Round two, the happy world. The game\'s maker: "Hunters burn less: meat eaters at the low, crocodile-like end of the real range (a tyrant eats about 25 kg of meat a day instead of 42); turned up again later as life gets harder... Just make them fat and happy and we\'ll slowly make it harder for them later." The share of "Food at rest" a meat eater burns: at 0.6 a grown tyrant burns about 44,000 kcal a day, about 25 kg of meat. At 1 as a plant eater does (round one: about 42 kg). Turning it up is a step on the ladder.'],
    ['moveMeat', 1, 0, 1, 1, '... and on the move', 'Round two. At 1 a meat eater also burns "Hunters burn less" of what walking and running cost it. Burning less at rest alone kept the tyrants fed but not the raptors, which walk about 1.7 km a day looking for prey and carcasses: over 15 short years their reserves sat under the 0.55 a female needs to breed most of the time. At 0 only its food at rest is cut.'],
    ['restPower', 0.75, 0.5, 1, 0.01, 'Big bodies eat less per kg', 'How food at rest grows with weight. At 0.75 (what real animals show) an animal ten times heavier eats 5.6 times more, not ten times. At 1 a big body would cost its full weight in food.'],
    ['armourFood', 0.35, 0, 1.5, 0.05, 'Armour', 'Extra food at rest for full armour, as a share of a plain animal\'s.'],
    ['attackFood', 0.25, 0, 1.5, 0.05, 'Weapons', 'Extra food at rest for the biggest teeth, claws, horns or club.'],
    ['muscleFood', 0.35, 0, 1.5, 0.05, 'Muscle', 'Extra food at rest for full top speed and stamina (the average of the two).'],
    ['brainFood', 0.6, 0, 2, 0.05, 'Brain', 'Extra food at rest for the biggest brain. Intelligence counts for half of the brain, memory a fifth, the four senses the rest.'],
    ['gutFood', 0.2, 0, 1.5, 0.05, 'Gut', 'Extra food at rest for the biggest gut (full digestion).'],
    ['immuneFood', 0.25, 0, 1.5, 0.05, 'Immune system', 'Extra food at rest for full immunity.'],
    ['displayFood', 0.15, 0, 1.5, 0.05, 'Display', 'Extra food at rest to grow and keep the brightest display.'],
    ['reachFood', 0.2, 0, 1.5, 0.05, 'Long neck', 'Extra food at rest for the longest reach.'],
    ['patrolFood', 0.2, 0, 1.5, 0.05, 'Patrolling', 'Extra food a day for an animal that holds a territory as hard as it can.'],
    ['healPace', 0.25, 0, 1, 0.05, 'Fast healing speeds the body', 'Full healing runs the whole body this much faster: it mends faster, and burns this much more at rest.'],
    ['thriftSlow', 0.2, 0, 0.6, 0.05, 'Saving water slows the body', 'Full water saving runs the whole body this much slower: it burns less, and runs, grows and heals slower.'],
    ['longLifeSlow', 0.2, 0, 0.6, 0.05, 'Long life slows the body', 'A full lifespan runs the whole body this much slower.'],
  ] },
  { id: 'move', label: 'Food when moving', tip: 'What moving burns on top of food at rest.', items: [
    ['moveFood', 0.0026, 0, 0.01, 0.0001, 'Food to move', 'Kcal burned walking a metre, for each kg carried raised to the power below (real animals: about 0.0026, Taylor and others). DAY clock: each metre walked counts the day\'s multiple (48 times at a 30-minute day), so a minute of walking costs 48 real minutes of walking: a tyrant that walks its whole day burns about its resting food again, and a full one that lies down saves it.'],
    ['movePower', 0.68, 0.4, 1, 0.01, 'Big bodies move cheaper per kg', 'How the cost of moving grows with the weight carried. Real animals: about 0.68, so a big animal spends less per kg to cover the same ground.'],
    ['sprintExtra', 2, 0, 6, 0.1, 'Running flat out costs extra', 'How much dearer each unit of ground is at top speed than at a walk (2: three times as dear). The extra grows steeply as speed climbs from a walk to flat out.'],
    ['walkSpeed', 1.32, 0.5, 3, 0.01, 'Walking speed', 'SEEN clock. Metres a second of an easy walk for a 1-tonne animal; a bigger one a touch slower, a smaller a touch faster (weight to the power -0.02): a tyrant 1.27 (a real T. rex about 1.28), a raptor 1.39. Walking is cheap; only speed above a walk costs extra and uses up breath.'],
  ] },
  { id: 'speed', label: 'Top speed', tip: 'A body\'s weight sets the fastest it could be; its build and what it carries decide how close it gets.', items: [
    ['speedFloor', 0.55, 0.1, 1, 0.01, 'Slowest build', 'The top speed of an animal with no speed trait at all, as a share of what real animals of its weight manage.'],
    ['speedBest', 1.25, 1, 2, 0.01, 'Fastest build', 'The top speed of an animal with the full speed trait, as a share of what real animals of its weight manage.'],
    ['loadSlow', 0.6, 0, 4, 0.05, 'Weight slows', 'How much carried weight costs speed (0.6: carrying an extra half of its weight costs about a quarter of its speed).'],
    ['armourWeight', 0.35, 0, 1, 0.01, 'Armour\'s weight', 'Full armour, as a share of body weight.'],
    ['weaponWeight', 0.08, 0, 0.5, 0.01, 'Weapons\' weight', 'The biggest weapons, as a share of body weight.'],
    ['gutWeight', 0.15, 0, 0.6, 0.01, 'Gut\'s weight', 'The biggest gut, as a share of body weight.'],
    ['reachWeight', 0.10, 0, 0.5, 0.01, 'Neck\'s weight', 'The longest neck, as a share of body weight.'],
    ['youngSlow', 0.6, 0.2, 1, 0.05, 'The young are slower', 'How fast a hatchling can run, as a share of what a body of its weight could do. It gains its full speed as it grows up, which is why hunters take the young.'],
    ['pacePower', 0.5, 0, 1.5, 0.05, 'A slow body runs slower', 'How much a slowed (or sped-up) body shows in its top speed.'],
    ['reachTurn', 1.0, 0, 3, 0.1, 'A long neck turns slowly', 'How much slower the longest-necked animal turns.'],
  ] },
  { id: 'fat', label: 'Reserves', tip: 'What an animal lives on between meals.', items: [
    ['fatBase', 0.06, 0.01, 0.3, 0.01, 'A lean animal\'s reserves', 'Reserves an animal with no fat trait can carry, as a share of body weight.'],
    ['fatMost', 0.30, 0, 0.8, 0.01, 'Extra at full fat stores', 'Extra reserves at the full fat trait, as a share of body weight. Carried reserves are weight, and slow the animal.'],
    ['fatFood', 2100, 700, 7000, 100, 'Food in a kg of reserves', 'Kcal a kg of reserves stands for.'],
  ] },
  { id: 'grow', label: 'Growing up and lifespan', tip: 'LIFE clock: years here are the lab\'s short years (4 days, 2 hours, at the defaults). The game\'s maker: "babies should grow up somewhat fast, like maybe in 3-5 real hours", and a grown life is its real breeding years, about 10 wet seasons for a tyrant.', items: [
    ['growYears', 0.126, 0.03, 0.6, 0.002, 'Years to grow up', 'For a plain animal, for each kg of adult weight raised to the power below (0.126: a tyrant grows up in about 2.25 years, 4 1/2 hours at the defaults; a raptor or runner in about an hour; brains, weapons and armour add to it).'],
    ['growPower', 0.25, 0, 0.5, 0.01, 'Big bodies grow up slower', 'How growing time rises with adult weight. Real animals: about 0.25.'],
    ['growBrain', 0.7, 0, 2, 0.05, 'A big brain grows slowly', 'How much longer the biggest brain takes to grow up.'],
    ['growImmune', 0.2, 0, 1, 0.05, 'Immunity slows growing', 'How much longer full immunity takes to grow up.'],
    ['growAttack', 0.2, 0, 1, 0.05, 'Weapons slow growing', 'How much longer the biggest weapons take to grow.'],
    ['growArmour', 0.15, 0, 1, 0.05, 'Armour slows growing', 'How much longer full armour takes to grow.'],
    ['growBonus', 0.3, 0, 1, 0.05, 'Slow growers end up bigger', 'How much heavier the slowest-growing adult is than the quickest of the same size trait.'],
    ['growFood', 5, 0, 4500, 0.5, 'Food to build a kg of body', 'Kcal each kg of growth costs on top of everything else. Real growth costs about 4,500 kcal a kg, but here the young grow up many times faster than food could build them (a tyrant in hours, not 18 years), so they eat what a real youngster eats and the rest of their growth comes free: at 5, a growing dome-head pays about a fifth of its food at rest for its growth, and grows up in its set time when fed.'],
    ['oldAge', 0.5, 0, 0.9, 0.05, 'Old age weakens', 'How much of its speed and strength an animal has lost by the very end of its span (the loss starts three-quarters of the way through). The old, like the young and the sick, are what hunters take.'],
    ['lifeYears', 3.5, 0.5, 15, 0.1, 'Grown life', 'LIFE clock. Years a plain animal lives once grown, for each kg of adult weight raised to the power below: its real breeding years, the game\'s maker\'s "about 10 wet seasons" for a tyrant (at 3.5: a tyrant about 11, a three-horn 11, a duck-bill 9, a dome-head 7, a runner 7, a raptor 6). Its whole span is growing up plus this.'],
    ['lifePower', 0.12, 0, 0.4, 0.01, 'Big bodies live longer', 'How the grown life rises with adult weight.'],
  ] },
  { id: 'young', label: 'Eggs and young', tip: 'Every clutch is one budget shared out among its eggs.', items: [
    ['clutchMost', 12, 2, 40, 1, 'Most eggs', 'With "A tonne\'s clutch" at 0 (the old lab\'s rule): the eggs in the biggest clutch.'],
    ['clutchTonne', 18, 0, 40, 1, 'A tonne\'s clutch', 'Round two. Real dinosaurs laid many eggs: a Troodon nest held about 24, an oviraptor\'s 22, a Protoceratops nest 15 to 30, a Maiasaura nest 30 to 40, a sauropod\'s 25 to 40; bigger kinds a few more. The eggs in a clutch of a kind that weighs a tonne grown, with a middling Clutch size gene (each step of the gene from the middle adds or takes up to 40%). At 18, with the power below: a raptor lays about 11, a runner or dome-head about 15, a duck-bill 16, a tyrant or three-horn about 18. "Many means fewer eggs" still cuts a clutch to what the family has room for. At 0 the old rule ("Most eggs").'],
    ['clutchPower', 0.1, 0, 0.5, 0.01, 'Big kinds lay more', 'Round two. How the clutch grows with adult weight (weight to this power): at 0.1 a 7-tonne tyrant lays a fifth more than a 1-tonne kind, a 75 kg raptor a fifth fewer.'],
    ['clutchWeight', 0.3, 0.05, 1, 0.01, 'Weight of a clutch', 'The whole clutch\'s weight in kg, for each kg of the mother\'s weight raised to the power 0.75 (so a big mother\'s clutch is smaller for her size).'],
    ['clutchSplit', 1, 0, 1, 0.05, 'Eggs share the clutch', 'At 1 the clutch\'s weight is shared evenly: twice the eggs, each half the size. At 0 every egg would get the whole budget, however many there were.'],
    ['brainClutch', 0.4, 0, 0.9, 0.05, 'Clever parents lay less', 'How much smaller the clutch of the most intelligent animal is.'],
    ['eggFood', 2100, 700, 7000, 100, 'Food in a kg of egg', 'Kcal the mother pays from her reserves for each kg of eggs.'],
    ['careFeed', 0.5, 0, 0.9, 0.01, 'Meals given to young', 'The share of each meal a parent at full parental care passes to its young.'],
    ['carryBack', 0.1, 0.02, 100, 0.02, 'Food worth carrying back', 'A mother goes back to a young one out of her reach when she holds food for it worth this share of its full reserves. Set it very high and she never goes back: the young must keep up with her.'],
    ['careDays', 0.5, 0, 1, 0.05, 'How long young are cared for', 'At full parental care, the share of their growing up the young spend at the parent\'s side.'],
    ['breedReserve', 0.55, 0.2, 0.95, 0.05, 'Fed well enough to breed', 'A female only breeds while her reserves are above this share of full.'],
    ['breedGap', 0.5, 0.2, 4, 0.1, 'Years between clutches', 'LIFE clock. The least time between one mating and the next. Round two: 0.5 (round one: 1), so a female who mated late in one breeding season is ready again at the start of the next: a well-fed grown female lays every rainy season.'],
    ['breedYoung', 1, 0, 1, 1, 'Breeds with young at her side', 'Round two. At 1 a mother whose last young are still in her care comes ready in the next breeding season all the same, as crocodiles and birds do: a well-fed grown female lays every rainy season. At 0 (round one) her young must be on their own first.'],
    ['payLaid', 1, 0, 1, 1, 'She pays for the eggs she lays', 'Round two. At 1 a mother pays for the eggs she lays, each its share of the clutch, so a clutch cut short by "Many means fewer eggs" costs her less. At 0 (round one) she paid for the whole clutch however few she laid.'],
    ['breedSeason', 0.5, 0, 0.5, 0.05, 'A breeding season', 'LIFE clock. The year has a wet half and a dry half. Above 0, a female comes ready to breed only in the part of the year when her young would hatch within this share of a year of the start of the wet season, when the plants are coming lush (mating, carrying the eggs and the days to hatch all counted). At 0, as before: she breeds whenever she is fed and ready, any time of the year.'],
    ['breedGrounds', 1, 0, 1, 1, 'Breeding grounds', 'At 1, each kind has a breeding ground on each bank (shown in the Land window): by water that lasts the year, in cover for the small kinds, in the open on good feeding for the big herds. A ready female with no male in reach goes there and waits; a grown male fed well enough to call goes there and stays about it (with a breeding season, in the season and keenly; without one, in his free time). A female carrying eggs goes there to lay them, so the nests lie together; once the young hatch she goes back to her herd or home with them.'],
    ['groundsWay', 1, 0, 1, 1, 'Grounds only if no mate', 'With breeding grounds on, at 1 (the game\'s maker: "they found a mate wherever they could, but if they couldn\'t then they would head to the breeding grounds; they should still eat and live their lives too"): an animal mates wherever it meets a mate. A ready female heads for her kind\'s ground only after a day with no male in reach, and a fed male only when no ready female is in reach. On the way they eat, drink, rest and flee as usual: the trip only decides which way they drift as they feed and wander. A female that mated away from the ground lays where she is. At 0, round six\'s grounds: the trip comes before eating, and every clutch is laid at the ground.'],
    ['groundsBoth', 1, 0, 1, 1, 'Both sexes alike', 'Round eight. The game\'s maker: "It should be a strong instinct to reproduce, so both sexes should be heading to the breeding ground." With breeding grounds the game\'s maker\'s way, at 1 a grown male fed and in season with no ready female in reach heads for the ground after the same wait, and with the same pull, as a ready female with no male in reach. At 0, as in round seven: the male went at once, the female after "Days before heading off".'],
    ['groundsPull', 0.35, 0.05, 0.8, 0.01, 'Pull of the breeding ground', 'Round eight. With breeding grounds the game\'s maker\'s way: how strongly an animal with no mate in reach is drawn toward its ground, weighed against its other needs (hunger, thirst, tiredness and fear count from 0 to about 1). 0.35: it walks on while less than about a third empty, and feeds, drinks and rests on the way when those needs are stronger, leaning toward the ground as it feeds. Near the ground the pull is 0.1 less. Round seven: 0.22.'],
    ['groundsWait', 0.05, 0, 0.25, 0.0125, 'Wait before heading off', 'Round eight, LIFE clock. With breeding grounds the game\'s maker\'s way: how long, in years, a ready animal goes with no mate in reach before it heads for its ground (0.05: a twentieth of a year, the old lab\'s day). A mate met anywhere comes first: "If they can mate where they are, then even better."'],
    ['groundsCall', 0, 0, 1, 1, 'A male\'s call comes first', 'Round eight. With breeding grounds the game\'s maker\'s way: at 1, a ready female who hears a male of her kind calling goes to him rather than to the ground ("The breeding ground is there just to help them find each other if they can\'t find a mate"). At 0, the ground came first once she had gone a while with no male in sight, even when one was calling.'],
    ['groundsAdapt', 2, 0, 2, 1, 'Where the ground is', 'Round eight. The game\'s maker: "The breeding ground should be able to adapt also. It should be where the dinosaur remembers seeing a large number of mating partners, or where it was born like salmon do." 0: each kind\'s ground, chosen from the land (round six). 1: each animal\'s own ground is where it remembers seeing the most grown animals of the other sex of its kind (the memory fades to half in a year; until it has one, its kind\'s ground). 2: where it was born, as salmon do (the first animals of a run: their kind\'s ground).'],
    ['gravidYears', 0.15, 0.05, 1, 0.01, 'Carrying eggs', 'LIFE clock. Years from mating to laying.'],
    ['incubateYears', 0.3, 0.05, 1.5, 0.01, 'Eggs hatch in', 'LIFE clock. Years the eggs lie in the nest (real dinosaur eggs took a third to half a year: 83 and 171 days in two kinds measured).'],
    ['nestLoss', 0.8, 0, 6, 0.1, 'Eggs lost a year', 'LIFE clock. The share of an unguarded nest\'s eggs lost in a year to small egg eaters too small to draw (counted each twentieth of a year).'],
    ['guardBlock', 0.9, 0, 1, 0.05, 'A guarded nest', 'How much of that loss a parent at full parental care prevents while she stays by the nest.'],
  ] },
  { id: 'mates', label: 'Grounds, groups and mates', tip: 'Who holds ground, who lives with whom, how males win mates, and calls. (The game\'s maker: "males are usually more territorial and females not so much.")', items: [
    ['groundSize', 900, 0, 2000, 50, 'A male\'s ground', 'A grown male whose Territory gene is above 0.3 holds a ground round his home: this many map units across from the middle to the edge for the highest Territory, less for less (a tyrant at 0.7 holds about 630). He keeps other grown males of his kind off it; the females that mate with him settle in it, several to one male. A male whose spot lies in another\'s ground holds none. At 0 the old rule: a hunting female will not nest while another nest of her kind lies within her own Territory\'s reach, and any grown animal drives others of its sex off its home range.'],
    ['familyYoung', 0.8, 0, 1, 0.05, 'Young stay with the group until', 'In a kind that hunts, the young of a female living in a male\'s ground stay with her after her care and her meals end, and feed where she feeds, at the group\'s kills and carcasses, until they are this share grown (if she dies, another female of the group takes them on). Then the young males leave to find ground of their own and the young females stay in the group. At 0 the old rule: once her care ends the young are on their own, and stay or leave by their Herding when grown.'],
    ['youngHunt', 1, 0, 1, 0.05, 'Young help hunt from', 'A young hunter past this share grown, still with its mother (in her care or in her family group), joins her hunts: when she sets out after prey it goes too, and keeps on while she does. Younger ones stay back while she hunts, and come to her after. At 1, none help (as before).'],
    ['showGap', 0.3, 0.02, 1, 0.02, 'A plain difference', 'Two males of a kind in a contest first size each other up: size, strength, weapons, health and how well fed (their blow, times their health, times their condition). The weaker gives way at once when he falls short of the other by this share or more, for a middling animal; Boldness makes him stand against a wider gap, Caution makes him give way at a narrower one. Most contests end so, without a blow.'],
    ['rivalBlows', 1, 0, 2, 0.05, 'Rivals\' blows', 'When neither gives way at the show they fight: each blow lands with this share of the force of a real attack, from the weapon the kind carries (a tyrant\'s bite bleeds and breaks bones, a dome-head\'s butt breaks ribs and jaws), and each may give up as the blows tell; a blow can kill. A male also challenges another that a ready female is going to, if he reckons he could win. At 0 the old rule: one shove, the stronger and bolder usually wins, and nobody contests over a female.'],
    ['callsADay', 1, 0, 4, 0.25, 'Calls a day', 'How often a grown male fed well enough to breed calls: a male holding a ground calls to hold it and to draw females; in a kind that holds no ground every such male calls to draw females. Females of his kind hear it and a ready one with no male in reach goes toward it; rival males hear it (a weaker one keeps away, a stronger one comes to challenge); hunters hear it too and come to see, which is what calling costs. Herd animals also give a warning call when one notices a hunter, and the herd mates that hear it grow watchful. At 0 nobody calls.'],
    ['callFed', 0.55, 0.2, 0.95, 0.05, 'Fed well enough to call', 'Only a grown male whose reserves are above this share of full calls (0.55: as fed as a female must be to breed).'],
    ['femaleCalls', 1, 0, 1, 1, 'A ready female calls', 'Round two. At 1 a female ready to breed with no male in reach calls for one (as often as a male calls), and grown males of her kind fed well enough to breed that hear it go to her, as an elephant cow\'s rumble brings bulls from kilometres off. At 0 only males call.'],
    ['callReach', 1500, 50, 4000, 25, 'A call carries', 'How far, in metres, the call of a 1,000 kg animal is heard by the keenest ears (round two: 1,500 m, the real island\'s distances: an elephant\'s rumble is heard 2 to 4 km off, a lion\'s roar 5 to 8; round one 400). Bigger animals call louder and lower and are heard farther (weight to the power 0.3: a 7-tonne tyrant about 1.8 times as far, a 75 kg raptor under half); an animal hears a call out to a quarter of this, plus its Hearing gene\'s share.'],
    ['pairUp', 1, 0, 1, 1, 'Males without ground pair up', 'At 1, two grown males of a kind that holds ground, neither holding any, pair up when they meet: they keep together, hunt together (each joins the other\'s hunt, as a pack does) and never drive each other off; if one takes a ground the other shares it. At 0 they live alone.'],
    ['packStay', 0, 0, 1, 1, 'Packs like wolves', 'At 1, in a kind that hunts in packs (Herding above 0.4: the raptors), the young males born in a male\'s ground stay in it when grown, as wolves do, and its male lets them be: only males from outside are driven off. When he dies, one of them takes the ground. At 0, as before: one leading male, and the young males leave to find ground of their own.'],
  ] },
  { id: 'numbers', label: 'How many', tip: 'The real-time lab. The game\'s maker: "Big dinos get smaller families, smaller dinos get more" (his examples: 3-4 tyrants, 4-6 three-horns, 5-15 runners, 4-8 duck-bills, 4-8 raptors). Each kind\'s family, the number a run starts with and the balancing hands\' usual number, comes from its adult weight by this rule. A number set by hand in the Species window comes first.', items: [
    ['familyN', 6, 1, 30, 0.5, 'A tonne\'s family', 'How many to a family for a kind that weighs a tonne grown.'],
    ['familyPower', 0.15, 0, 0.6, 0.01, 'Big kinds have smaller families', 'How the family shrinks with adult weight (weight to minus this). At 0.15: a tyrant or three-horn 4, a duck-bill 5, a dome-head or runner 7, a raptor 9, about 36 for the six kinds.'],
  ] },
  { id: 'hands', label: 'Balancing hands', tip: 'The game\'s maker: "Maybe we can kind of cheat and make babies try to balance out the existing sexes. If death is a lot less common, at least to the species that have small numbers, then it could balance out. And maybe species that are fewer can have more eggs." Each works from the kind\'s numbers on the map at that moment, against its usual numbers at this scale (the Species window shows them). All three are off at 0.', items: [
    ['handSexes', 1, 0, 1, 0.1, 'Babies balance the sexes', 'Above 0, a hatchling is more likely to be of the sex its kind is short of (round two: counting the young as well as the grown): at 1, a kind with twice as many females as males hatches about two males in three, never more than 85 in 100 of one sex. At 0 a hatchling\'s sex is a coin toss. Round two: on by default (round one: off), because in the happy world with families of 4 to 9 the kinds that died out nearly all ran out of one sex.'],
    ['handEggs', 1, 0, 2, 0.1, 'Fewer means more eggs', 'Above 0, a kind below its usual numbers lays more eggs, more the further it has fallen: at 1, a kind at half its usual numbers lays half as many again, and one nearly gone nearly twice as many. The extra eggs cost the mother nothing more.'],
    ['handDeath', 1, 0, 1, 0.05, 'Fewer means less death', 'Above 0, a kind below its usual numbers dies less often: when one of its animals would die (of anything), it is spared with a chance of this times how far the kind has fallen (at 1, a kind at half its usual numbers is spared half its deaths). A spared animal is left weak but alive: a hunter loses its kill, a starving or parched one finds a little to keep it going, the old live another day.'],
    ['handFull', 1, 0, 1, 1, 'Less death on the full-size land too', 'With "Fewer means less death" on: at 1 it works at every size of land, as in round six; at 0 only on land smaller than the full size (the game\'s maker chose it off on the full-size land and on for a quarter and a handful).'],
    ['crowdOld', 1, 0, 1, 1, 'The old make room', 'Round two. With "Many means fewer eggs": at 1 an animal in the last quarter of its life is not counted against its family, so young that will replace the old hatch while the old are still about. Without it (round one, 0) a kind at its brake laid no eggs until a whole age group died off together, and then often had only one sex left.'],
    ['handCrowd', 2, 0, 6, 0.1, 'Many means fewer eggs', 'The real-time lab, the mirror of "Fewer means more eggs": above 0, a kind above its usual numbers (its family, young and all) lays fewer eggs, the more so the further above it is: at 2, a kind a quarter above its usual numbers lays half its eggs, and one half above lays none until its numbers fall back by old age or a hunter. It never takes an animal away. At 0 it lays as many as ever.'],
  ] },
  { id: 'smart', label: 'Smarter hunters', tip: 'Round seven. The game\'s maker: "try to imagine yourself in the shoes of the starving dinosaur. What would you do?" On small land the hunters starved with food on the island: out of their reach, searched for over the same ground, hunts dropped to sleep, and the night, when the plant eaters sleep, unused. Each rule is its own number; 0 is as before.', items: [
    ['reachSmall', 0, 0, 1, 0.1, 'A longer reach on small land', 'The real-time lab: 0. The island is the land at its real size, so a hunter sees, smells and hears its real distances. Above 0, on land whose plants feed fewer than the full size a hunter reached farther, by how much fewer animals the land held (round seven).'],
    ['huntMemory', 1, 0, 1, 1, 'Hunters remember', 'At 1, a hunter with nothing in sight remembers where it has searched in the last twenty days and where it has seen prey, and at what time of year; it sets out for the likeliest ground (where prey was seen at this season, and ground it has not searched lately) and keeps going until it gets there. A place it searched and found empty it forgets. At 0, as before: it wanders a few steps at a time and goes back again and again to where it last saw prey.'],
    ['ambush', 0, 0, 1, 1, 'Waiting in ambush', 'At 1, a hungry hunter with nothing worth chasing in sight may lie in wait where the plant eaters come to drink or have just passed (their fresh scent; the water\'s edge first), still and hard to see, for up to half a day; prey that come in reach are taken by surprise and are easier to catch. At 0, as before.'],
    ['nightHunt', 1, 0, 1, 0.1, 'Hunting by night', 'Above 0, a hunter that sees nearly as well by night as by day (a raptor; a tyrant much less so) sleeps by day and stays up by night, when the plant eaters sleep and see half as far; at 1, fully. At 0, as before: it rests when it is tired, day or night.'],
    ['huntFinish', 1, 0, 1, 0.1, 'Finish the hunt before sleeping', 'Above 0, tiredness pulls less on a hunter while it is on a hunt, so it does not break off a hunt it could win to lie down: at 1, half as hard (a hunt still ends when the prey gets away, the hunter runs out of breath, or the chase has gone on too long). At 0, as before: tiredness ended 45 of every 100 hunts of a starving raptor on a quarter of the land.'],
    ['smartFull', 1, 0, 1, 1, 'Smarter hunters on the full-size land too', 'The real-time lab: 1. The island is the land at its real size with families, not crowds, so the rules made for small numbers (Hunters remember, Waiting in ambush, Hunting by night, Finish the hunt, Head for water holes) work everywhere. At 0, only on land smaller than the full size.'],
    ['riskFree', 1, 0, 1, 0.1, 'Sure meat first', 'The game\'s maker: "hunters should have a preference for risk-free meat that is available to them." Above 0, a hunter weighs a carcass it can smell, with no danger by it, against what its hunt can be expected to bring (its chance to catch and bring down the prey, times the meal): at 1 it takes the sure meat whenever that is as much as the hunt is likely to give. At 0, as before: hunger alone decides, and the hunt\'s odds and risk are not weighed.'],
    ['huntWater', 0, 0, 1, 1, 'Head for water holes and herd grounds', 'The game\'s maker: "If I was a hungry Trex... I would wander to a new watering hole. I would be smelling for trails... They should wander to a destination and not aimlessly." At 1, a hungry hunter with nothing in sight and no trail to follow sets out for a destination and keeps going: a water hole it has not been to lately (where the herds must come to drink), or ground where it smells the herds have been; never a few steps this way and that. At 0, as before (or as "Hunters remember" chooses).'],
    ['packFlank', 0, 0, 1, 0.1, 'Packs attack from the sides', 'The game\'s maker: "Like the raptors in Jurassic Park, always having one that is easy to see while two others move in to attack from the sides." Above 0, when a pack hunts, the one that began the hunt comes on in plain sight while the pack mates it called in circle to the prey\'s left and right before they close; a pack counts on hitting from the side when it weighs prey. Works with "Blows by angle". At 0, as before: every pack mate runs straight at the prey.'],
    ['angles', 0, 0, 1, 0.1, 'Blows by angle', 'The game\'s maker: "a raptor attacking a bone head or 3 horn straight on should be up against some extreme armor. But a dino that can attack from the side should do significantly more damage." Above 0, a blow counts by where it lands: on the front of a kind with a guard there (the three-horn\'s frill and horns 0.8, the dome-head\'s dome 0.7: Species) it is cut by that much; from the side it does "A blow from the side" times as much, from behind twice (at 1). At 0, as before: a blow is a blow from any side.'],
    ['bodies', 1, 0, 1, 1, 'Bodies take up room', 'Round two (the plan\'s physics, first step). At 1 every animal is a rounded box from hips to chest along its heading, as wide as its kind\'s body (a tyrant about 2.5 m, a raptor half a metre), and no animal walks through another: where two meet they are pushed apart, the lighter moved more (each by the other\'s share of their weights), so a walker slides past or shoves by weight, and a mother standing between a hunter and her young is really in its way. At 0 (round one) bodies pass through each other.'],
    ['trees', 1, 0, 1, 1, 'Trees and boulders block', 'Round two. At 1 the island\'s trees and fallen boulders (from its land file) are fixed circles a body cannot pass: it slides along them, and finds its way between them on the land file\'s fine cells (about 4 m), each size of body only where it fits. At 0 (round one) they are only shade and food.'],
    ['trunkPass', 0.05, 0, 0.5, 0.01, 'Thin trunks', 'Round two. The thickest trunk (its radius, in metres) a body of a tonne walks straight through, bending or breaking it; more for heavier bodies, by weight to the third (a tyrant about 0.1 m, a raptor 0.02). Thicker trunks, and boulders too big to step over, are in its way.'],
    ['rockStep', 1, 0, 4, 0.1, 'Rocks it steps over', 'Round two. The biggest fallen rock (across, in metres) a body of a tonne steps over; more for heavier bodies, by weight to the third (a tyrant about 1.9 m, a raptor 0.4). Bigger boulders are in its way.'],
    ['hornHealth', 1, 0.2, 1, 0.05, 'A three-horn\'s health', 'Round two, the game\'s maker on a raptor pack against a lone three-horn: "Just make the 3horn have less health or make it so the raptors dodge the 3horn more." A grown three-horn\'s health as a share of what its body would give it: every blow takes that much more of it. At 1, as its weight and armour give.'],
    ['dodge', 0.75, 0, 0.9, 0.05, 'Raptors dodge', 'Round two, his other idea, chosen. The chance that a blow from a big plant eater misses a small quick hunter that is going for it (stalking, chasing or fighting it): the raptor steps out of its charge and its horn sweep. Only for a hunter under a quarter of its weight and quicker on its feet, all of it once twice as fast; a hunter\'s bite is never dodged. A pack counts on it when it weighs taking one on. Staged (a lone grown three-horn, 20 scenes, with Blows by angle and packs from the sides on): at 0.75 five raptors bring it down 15 times in 20 and lose about one raptor; seven 19 times in 20, losing one every other time. At 0 every blow lands (five: 8 times in 20, two or three raptors lost).'],
    ['sideBlow', 10, 1, 30, 0.5, 'A blow from the side', 'Round eight. With "Blows by angle": how many times a plain blow a blow on the side does. The game\'s maker: "A side slash does ten times a front one: about 28 blows, so a pack of five could do it." Round seven: 3.'],
  ] },
  { id: 'herds2', label: 'Herds and the hunted', tip: 'Round seven. The game\'s maker: "if the raptors make a kill then I think the rest of the dome-heads should try to get away from the raptor herd. Maybe the herbivores can try to mingle too... When the number of predators drops then the herbivores will spread out more... Then the meat eaters numbers builds up some more and the herbivores group up more for defense." Each rule is its own number; 0 is as before.', items: [
    ['standBy', 0, 0, 1, 0.1, 'Mothers stand at the young one\'s side', 'Round eight. The game\'s maker chose "Mothers only stand and face the hunter at the young one\'s side (they do not walk toward it)": "Logically if a mom is in between a hunter and a baby then the baby should be safer." Above 0, a plant-eating mother whose young is hunted takes it as seriously as a hunt on herself, before her rest or her meal: she goes to the side of the young one the hunter is after, on the hunter\'s side, and stands there facing it, striking if it comes in reach. A hunter cannot strike the young one past her and must go round her, in her reach, and it weighs a mother standing guard as that much more of a risk. The young one keeps behind her. At 0, as before.'],
    ['sizeUp', 1, 0, 1, 1, 'Mothers size up the hunter', 'Round eight. The game\'s maker: "the hunter and the mom [ac]knowledge each other and they should size each other and the situation up. If it is a hopeless situation for the mom (they are a runner, or outnumbered) then they should run and live to create more babies. If they have a chance at making the hunter back down (They are a 3horn and it\'s 1 on 1, or they have some fighting ability and have some support form the herd), then the stand their ground and the hunter has to deal with them." At 1, a plant-eating mother whose young a hunter goes for weighs her chance: the blows her side (herself and the grown herd mates within 60 of her that could hurt it) would need to hurt it badly, against the blows it and the hunters with it would need to kill her (her front guard counts with Blows by angle). Hopeless if she could simply outrun it (a runner), if the hunters outnumber her side, or if her chance is under "A chance to stand": she runs, and her young runs too. Otherwise she stands at the young one\'s side facing it, and the herd mates who could fight stand with her. The hunter sizes her up with them as a risk, and may not slip round her to the young: it takes her on, or backs down.'],
    ['sizeBar', 1, 0.2, 5, 0.1, 'A chance to stand', 'Round eight. With "Mothers size up the hunter": how many times fewer blows her side must need than the hunters\' side for her to stand (1: her side would hurt it badly before it could kill her).'],
    ['youngStay', 0, 0, 1, 0.1, 'Young stay with the herd', 'The game\'s maker: "the young herbivores... should try to stay with the herd until they can defend themselves better. Id expect a certain amount of randomness that gives hunters an opportunity to pick them off sometimes. But normally mothers should be trying to get in between hunters and thier young." Above 0, a plant eater under half grown keeps close to its mother, or to the middle of its herd once her care ends, and does not set off alone for far feeding; when it sees a hunter it runs to its mother or the herd rather than just away (at 1, nine times in ten). A mother that sees a hunter near her young puts herself between them. At 0, as before.'],
    ['fastYoung', 0.5, 0, 1.25, 0.05, 'Runners grow up fast', 'The game\'s maker: "runners should grow up fast so the vulnerable period is small." Above 0, a kind whose defence is speed (the runner: Species) grows up faster, eating as much in a shorter time: at 0.5 in 80% of the time (round eight, his choice), at 1 in 60%, at 1.25 in half. At 0, as before.'],
    ['domeTough', 1, 0, 1, 0.1, 'Dome-heads fight back', 'Above 0, dome-heads are born with more of the traits that fight: at 1, Attack +0.25 (a harder head-butt), Armour +0.2 and Boldness +0.2 (they stand and butt rather than run). They pay for it like any trait: more food, slower growing. From the next run.'],
    ['domeWay', 2, 0, 2, 1, 'The dome comes in', 'Round eight. The game\'s maker: "For the domes lets just start calculating the dome drawbacks once it hits puberty and gets the benefit of the dome. Or we can just not have so many drawbacks." With "Dome-heads fight back" on: at 1 the dome (the attack and armour it adds) is not there while a dome-head grows up, neither its good nor its cost; it comes in when the dome-head is grown and old enough to breed, and is paid for like any trait from then on. At 2 the same, and then it costs no speed and only "Food for the dome" of what it would. Round seven\'s tough dome-heads died out more because their young paid the full bill from the day they hatched and starved, while the toughness only saved the grown. At 0, as in round seven: from the egg, full price.'],
    ['domeBone', 0.25, 0, 1, 0.05, 'Food for the dome', 'Round eight. With "The dome comes in" at 2: the share of the food the dome\'s attack and armour would cost a grown dome-head. The game\'s maker: "if it\'s just bone it doesn\'t really consume a bunch more calories."'],
    ['domeArmour', 0.2, 0, 0.6, 0.05, 'The dome\'s armour', 'Round eight. With "Dome-heads fight back": how much Armour the dome adds (round seven: 0.2).'],
    ['domeGuard', 0.7, 0, 0.95, 0.05, 'The dome on the front', 'Round eight. With "Blows by angle": the share of a blow on a dome-head\'s front that its dome turns (round seven: 0.7).'],
    ['domeHis', 1, 0, 1, 1, 'The dome as the game\'s maker measured it', 'Round eight. The game\'s maker: "the dome head has 80% armor from the front 60 degrees. The sides have minimal armor. Only like an ankylosaurus will have good armor values all the was around. I\'d still give like 15% armor for a small adult dinosaur, with a baby dino having 0% (or an unarmored human)." With the dome coming in at puberty, at 1 a dome-head\'s body stops "Armour on the sides" of a blow from any side (nothing at hatching, rising as it grows), and once grown its dome stops "The dome stops" of a blow on the front arc, whatever "Blows by angle" says. Its Armour trait and the round-seven guard no longer count. At 0, as with the dome coming in alone: the Armour trait (about a third of a blow stopped, grown, a seventh at hatching) and, with Blows by angle, the guard on the front.'],
    ['domeFront', 0.8, 0, 0.95, 0.05, 'The dome stops', 'Round eight. With "The dome as the game\'s maker measured it": the share of a blow on a grown dome-head\'s front arc that its dome stops. His words: 80%.'],
    ['domeArc', 60, 10, 180, 5, 'The dome\'s front arc', 'Round eight. With "The dome as the game\'s maker measured it": how wide the front the dome covers is, in degrees (60: half that either side of where it faces).'],
    ['domeSide', 0.15, 0, 0.6, 0.05, 'Armour on the sides', 'Round eight. With "The dome as the game\'s maker measured it": the share of a blow from any side a grown dome-head\'s body stops ("minimal armor": his words, 15% for a small grown dinosaur, 0% for a baby). A young one stops this much times how far grown it is.'],
    ['moveOff', 1, 0, 1, 1, 'The herd moves off after a kill', 'At 1, plant eaters that see or hear one of their own herd killed by a hunter move off together, away from the kill, about a day\'s walk, and keep away from that place for two days. At 0, as before: a kill nearby changes nothing.'],
    ['wanderAway', 0, 0, 1, 0.1, 'Wander away from the hunters', 'Above 0, a plant eater remembers where it last saw a hunter (for three days); it is keener to leave feeding near there, and when it moves to new feeding it chooses ground away from it. At 0, as before.'],
    ['mingle', 0, 0, 1, 0.1, 'Keep near the three-horns', 'Above 0, smaller plant eaters (under a tonne grown: runners and dome-heads) in a herd of their own drift, herd and all, toward the big armed herds that stand and fight (three-horns) when they see them, and feed beside them, without giving them a wide berth; and a hunter weighs the danger of the armed animals round its prey, so prey among three-horns is hard to pick off. At 0, as before.'],
    ['herdCycle', 1, 0, 1, 0.1, 'Herds bunch up or spread out', 'Above 0, a plant eater\'s alarm rises when it sees hunters and when one of its herd is attacked or killed, and falls over a few calm days. An alarmed herd keeps tight; a herd that has seen no hunters lately spreads out to feed wider (at 1, from a third as far apart to twice as far as now). At 0, as before.'],
  ] },
  { id: 'heat', label: 'Heat and cold', tip: 'Armour and a warm coat hold heat in.', items: [
    ['heatArmour', 0.6, 0, 2, 0.05, 'Armour holds heat', 'How much sooner a fully armoured animal overheats.'],
    ['heatInsul', 0.8, 0, 2, 0.05, 'A warm coat holds heat', 'How much sooner a fully insulated animal overheats.'],
    ['heatSize', 0.12, 0, 0.4, 0.01, 'Big bodies hold heat', 'How overheating rises with weight (a big body has less skin for its bulk).'],
    ['coldFood', 0.6, 0, 2, 0.05, 'Cold nights cost food', 'Extra food on the coldest night for an animal with no insulation, as a share of its food at rest. Small animals pay more.'],
  ] },
  { id: 'senses', label: 'Senses', tip: 'How far each sense reaches, and what paying attention costs.', items: [
    ['sight', 260, 60, 500, 5, 'Sight', 'How far the sharpest eyes see a 100 kg animal in the open, in map units.'],
    ['glare', 0.5, 0, 1, 0.05, 'Glare', 'How much full night sight costs in daylight.'],
    ['hear', 150, 30, 400, 5, 'Hearing', 'How far the sharpest ears hear a running animal.'],
    ['smell', 170, 30, 400, 5, 'Smell', 'How far the keenest nose smells an animal (a carcass carries more than twice as far).'],
    ['sizeSeen', 0.12, 0, 0.4, 0.01, 'Big bodies are seen', 'How much farther off a bigger animal is seen.'],
    ['displaySeen', 0.6, 0, 2, 0.05, 'Display is seen', 'How much farther off the brightest display is seen.'],
    ['camoHide', 0.6, 0, 0.95, 0.05, 'Camouflage hides', 'How much nearer a watcher must be to see the best camouflage.'],
    ['camoDull', 0.6, 0, 1, 0.05, 'Camouflage dulls display', 'How much of its display the best-camouflaged animal loses.'],
    ['startle', 0.18, 0, 0.6, 0.01, 'Hearing startles', 'Feeding time the sharpest ears lose to harmless noise.'],
    ['falseAlarm', 0.22, 0, 0.6, 0.01, 'Caution loses time', 'Feeding time the most cautious animal loses to false alarms.'],
    ['distract', 0.12, 0, 0.6, 0.01, 'Smells distract', 'Feeding time the keenest nose loses to following smells.'],
    ['learnCalm', 0.6, 0, 1, 0.05, 'Clever animals calm down', 'How much of the time lost to false alarms the most intelligent animal learns to save.'],
  ] },
  { id: 'scent', label: 'Scent trails', tip: 'Every animal leaves scent on the ground as it goes. Hunters follow the trails of plant eaters; plant eaters grow wary on a hunter\'s trail. (The Scent trails switch is in the Balance window.)', items: [
    ['scentHalf', 8, 1, 48, 1, 'A trail lasts', 'Hours for a trail to fade to half (a day is 24 hours). At 8, a trail is a tenth as strong after a day.'],
    ['scentRain', 1, 0, 4, 0.1, 'Rain washes it', 'How much faster a trail fades at the height of the wet season (1: twice as fast).'],
    ['scentHurt', 2, 0, 6, 0.5, 'The hurt smell stronger', 'How much stronger the trail of a bleeding or infected animal is (2: three times as strong). A sick one smells half of that stronger.'],
    ['scentFaint', 0.12, 0.01, 2, 0.01, 'Faintest trail followed', 'The weakest scent the keenest nose will pick up and follow (a 400 kg animal leaves about 1 where it has just stood; a herd leaves many times that). A poorer nose needs it stronger.'],
    ['scentWary', 0.25, 0.01, 2, 0.01, 'Hunter scent that alarms', 'The weakest hunter\'s scent that makes the keenest-nosed plant eater wary. While wary it watches from farther off, and loses feeding time.'],
    ['waryTime', 0.15, 0, 0.5, 0.01, 'Wariness costs feeding', 'The share of its feeding time an animal loses while it is wary of a hunter\'s scent.'],
  ] },
  { id: 'food', label: 'Eating and drinking', tip: 'How fast food goes in and how much of it counts.', items: [
    ['bite', 0.0012, 0.0001, 0.005, 0.0001, 'Bite rate', 'SEEN clock. Kg eaten a real minute where food is plentiful, for each kg of body weight raised to the power 0.75 (a three-horn about 1 kg a minute). Each mouthful counts the day\'s multiple (48 times at a 30-minute day), so a grazer eats for about half to two thirds of its day. (A real elephant takes about 0.2 kg a minute. This lab\'s plants give about 350 kcal a kg digested against a real 550, its animals pay for their traits on top of their resting food, and they lose feeding time to watching, so they bite about four to five times as fast as a real grazer.)'],
    ['halfFood', 40, 5, 600, 5, 'Thin pickings', 'The amount of a plant left in a cell at which an animal can only eat at half its bite rate.'],
    ['digestBase', 0.35, 0.1, 0.8, 0.01, 'Plain gut', 'The share of a meal a plain gut turns into food.'],
    ['digestGain', 0.3, 0, 0.6, 0.01, 'Best gut adds', 'The extra share the biggest gut gets from a meal.'],
    ['generalistLoss', 0.35, 0, 0.9, 0.05, 'Wide diet, less from each', 'How much less the widest diet gets from its own main foods.'],
    ['generalistGain', 0.7, 0, 1, 0.05, 'Wide diet, more foods', 'How much the widest diet gets from the foods it can stretch to.'],
    ['meatValue', 2, 1, 8, 0.1, 'Meat is richer', 'How much more food a kg of meat is than a kg of fresh plants (2: about 2,200 kcal a kg, 1,760 once digested, a real whole carcass about 1,700).'],
    ['waterUse', 0.2, 0.05, 2, 0.05, 'Water a day', 'DAY clock. The share of a full drink a plain animal uses up in a day (0.2: a full drink lasts five days).'],
    ['waterDay', 0.2, 0.05, 1, 0.01, 'Litres a day', 'DAY clock. Litres of water a body needs in a day, for each kg of its weight raised to the power 0.75 (0.2: a tyrant about 150, a three-horn 170, a raptor 5). Sets how big a full drink is.'],
    ['drink', 0.027, 0.005, 0.2, 0.001, 'Gulps', 'SEEN clock. Litres a real minute it drinks, for each kg of its weight raised to the power 0.75 (a tyrant about 21 litres a minute). Each gulp counts the day\'s multiple, so a tyrant drinks a day\'s water in about 9 seconds.'],
    ['thriftSave', 0.6, 0, 0.9, 0.05, 'Water saving saves', 'How much less water the thriftiest animal uses.'],
    ['waterPerFood', 3, 1, 8, 0.1, 'Water needed with food', 'The kg of water a body needs for each kg of dry food it eats (farm cattle: about 3 to 6). Food that carries this much or more means no need to drink.'],
    ['wetLeaf', 0.8, 0.4, 0.92, 0.01, 'Water in lush plants', 'The share of a green plant that is water at the height of the rains (fresh pasture: about four fifths).'],
    ['dryLeaf', 0.15, 0.05, 0.8, 0.01, 'Water in parched grass', 'The share of the low plants that is water in a full drought (standing dry grass is like hay: about a seventh).'],
    ['dryBrowse', 0.5, 0.05, 0.8, 0.01, 'Water in dry-season leaves', 'Shrubs and trees are deep rooted and keep more of their water through the dry season: about half.'],
    ['meatWater', 0.68, 0.3, 0.85, 0.01, 'Water in meat', 'Meat and blood are about two thirds water; so are insects, fish and eggs.'],
    ['smallFood', 10, 1, 200, 1, 'Insects feed small bodies', 'Animals up to this weight (kg) can live on insects and other small fry; heavier ones get less and less from them.'],
    ['starveDays', 3, 0.5, 10, 0.5, 'Days to starve', 'How long an animal lasts once its reserves are gone.'],
    ['thirstDays', 2, 0.5, 6, 0.5, 'Days without water', 'How long an animal lasts once it is completely dry.'],
    ['sleepShare', 0.3, 0.1, 0.8, 0.01, 'Sleep', 'DAY clock. The share of each day a meat eater needs to rest (a lion rests about 20 hours; a well-fed hunter also lies up with "Full hunters rest").'],
    ['rouse', 1, 0, 1, 1, 'Woken in the dark', 'Round two. The game\'s maker: they sleep the dark hours through, "Unless they are attacked in the night". At 1 a hunter breaking from its stalk into a charge at a sleeper, or a blow, wakes it at once with its senses full, and wakes its herd mates within 60 m and its mother: they run, stand with their young or fight back as by day. A slow, quiet stalk wakes nobody. At 0 (round one) a sleeper only woke to what its sleeping senses caught, or to a blow.'],
    ['sleepPlant', 0.15, 0, 0.6, 0.01, 'Sleep (plant eaters)', 'The real-time lab, DAY clock. The share of each day a plant eater needs to rest: real big grazers sleep 2 to 4 hours and eat for 16 (an elephant), so they can feed for most of the day. At 0, the same as "Sleep".'],
    ['restedToRise', 0.1, 0, 1.3, 0.05, 'A hunter sleeps till rested', 'A hunter that has lain down stays down until its tiredness has fallen to this (0 is fully rested, 1 a full day awake), unless danger or thirst moves it. At 1.3 hunger gets it up half rested, too tired to hunt.'],
  ] },
  { id: 'hunt', label: 'Hunting and fighting', tip: 'How a blow lands, how long a chase lasts, what a kill is worth.', items: [
    ['wound', 0.2, 0.02, 1, 0.01, 'A blow\'s damage', 'The share of its health one blow takes from an animal exactly as tough as the attacker is strong. A blow\'s force and a body\'s toughness both grow with weight to the power two-thirds.'],
    ['armourAll', 0.15, 0, 0.6, 0.01, 'A grown body stops', 'The game\'s maker\'s armour rule: "I\'d still give like 15% armor for a small adult dinosaur, with a baby dino having 0%". The share of any blow a grown body with no Armour gene stops, from any side; a hatchling stops nothing, rising as it grows.'],
    ['armourGene', 2, 0, 8, 0.1, 'Armour blocks', 'How much the Armour gene adds to that, from any side: "Only like an ankylosaurus will have good armor values all the way around." At 2 a club-tail (Armour 0.95) stops about 70% all round, a three-horn (0.45) 40% on its sides, a tyrant 25%, a runner or raptor 15%. A kind\'s guarded front (the three-horn\'s frill, the dome-head\'s dome: Species) stops more on its front arc.'],
    ['strikeEvery', 2, 0.5, 10, 0.5, 'Seconds between blows', 'SEEN clock. How long an animal takes to strike again.'],
    ['windSecs', 40, 5, 300, 1, 'Breath', 'SEEN clock. Seconds a plain animal can run flat out before it must slow down (more stamina: up to nearly twice as long; a raptor about a minute).'],
    ['huntBelow', 0.8, 0.1, 1, 0.05, 'Hungry enough to hunt', 'With "Full hunters rest" on, a hunter only hunts while its reserves are below this share of full.'],
    ['berth', 3.5, 0, 8, 0.1, 'A wide berth', 'An armed animal that stands its ground turns on whatever comes within 14 map units. The most cautious animal keeps this many times that distance from one that would get the better of it; the least cautious keeps no margin at all, and Boldness narrows it further. (3.5 is the old flat 50 units.) At 0 nothing keeps clear of anything.'],
    ['carcassRepay', 1, 0, 10, 0.5, 'A carcass must repay the walk', 'A hungry meat eater sets out for a carcass only if what will be left of it when it arrives is worth this many times the food that walking there and back burns. At 0 the old rule: any carcass holding a sixtieth of what it needs.'],
    ['huntBar', 0.2, 0, 0.8, 0.01, 'Sure enough to hunt', 'How good a hunter\'s chances must look (can it catch it, can it bring it down, will it get hurt) before it tries.'],
    ['hungerHunt', 0.5, 0, 2, 0.1, 'Hunger drives the hunt', 'Above 0, the hungrier a hunter (from a fifth empty to four fifths empty), the readier it is to hunt and the more it risks: it settles for slimmer chances, takes on prey with more fight in it, keeps a chase going longer, goes nearer armed animals, gets up from rest sooner, and will leave a carcass that would not fill it for a hunt. A well-fed one rests or scavenges as before. 1 is the full effect at four fifths empty; 2 reaches it at about half empty. At 0, as before.'],
    ['learnHunt', 0.5, 0, 2, 0.1, 'A hunter learns from carcasses', 'Above 0, every hunter keeps a tally of how its trips to carcasses paid: the food it got against the walk (a trip that filled half its hunger or more after the walk counts as paid in full; one that found scraps, nothing, or a bigger hunter counts as nothing). The worse they have paid, the more it leans toward hunting prey in reach instead of walking to a carcass. At 0, it does not learn and a carcass in reach always wins, as before.'],
    ['killRatio', 0.5, 0, 1, 0.05, 'Bigger hunters take a kill', 'Above 0, a meat eater feeding at a carcass drives off any meat eater of another kind feeding there that weighs less than this share of it (a tyrant drives raptors off its kill, or off theirs), and a smaller hunter coming up to a carcass it is by is driven off with a show of size instead of fought: as before, a tyrant, even a young one, would turn on a raptor that came close and often kill it. The one driven off keeps away from that carcass for half a day. At 0, as before.'],
    ['dangerAlways', 1, 0, 1, 1, 'Danger whatever it is doing', 'At 1, a hunter that could hurt it counts as a danger whether it is hunting, walking, feeding at a carcass or lying up: it is noticed as far off as a hunter on the prowl (at 0 a feeding or resting one was only noticed at under half that). One that is not after it is not run from: it is kept clear of. The animal walks round it at a distance (more for a cautious animal, less for a hungry one) and only moves off if it finds itself inside that.'],
    ['dangerAhead', 1, 0, 2, 0.1, 'Weigh danger before setting out', 'Above 0, an animal weighs the dangers it can see before it sets out: a carcass with a big hunter by it, or water with a hunter or an armed herd at it, is worth less to it by this much. It goes to another carcass or to other water, or waits, unless hunger or thirst leave it no better choice: the hungrier or thirstier it is, the more risk it takes (from half empty; at nine tenths empty it goes anyway).'],
    ['warnFirst', 1, 0, 1, 1, 'Warn before striking', 'At 1, an animal that stands its ground against something that is not attacking it makes a show first: it faces it and stands tall. It strikes only if the other keeps coming at it once the show has gone on a little while, or strikes it, or hunts its young or its herd. An animal being warned off sees the show and keeps clear, even one strong enough to win. At 0 it struck whatever came within reach.'],
    ['takeDown', 1, 0, 2, 0.1, 'A pack may take down a big hunter', 'Above 0, a hunter of another kind more than four times its weight is never hunted by chance as ordinary prey. A pack (three or more grown pack mates together) may choose to take one down: only one on its own (no others of its kind near, no mother at hand), and only when the pack\'s numbers against the target\'s size, strength and health say it would cost each of them no more than this share of its health (at 1: a fifth when the pack is just hungry, up to three fifths when it is starving). Grown tyrants are too strong for a raptor pack; a young one on its own, or a badly hurt one, may not be.'],
    ['meatShare', 0.6, 0.2, 0.9, 0.05, 'Meat on a carcass', 'The share of a dead animal\'s weight that can be eaten.'],
    ['meatBite', 0.0065, 0.0005, 0.05, 0.0005, 'Meat goes down', 'SEEN clock. Kg of meat it eats a real minute, for each kg of body weight raised to the power 0.75 (a tyrant about 5 kg a minute). Each mouthful counts the day\'s multiple: a tyrant eats a day\'s need in about 18 seconds.'],
    ['openCarcass', 30, 1, 200, 1, 'Opening a carcass', 'A scavenger can open a carcass with up to this many times its own weight in meat on it. A bigger one it must leave until something bigger has opened it (its own kills it can always eat).'],
    ['rotDays', 6, 1, 20, 0.5, 'Days a carcass lasts', 'How long before a carcass has mostly rotted away.'],
    ['forestSlow', 0.5, 0, 0.9, 0.05, 'Forest slows big bodies', 'How much thick forest slows the biggest animals (small ones slip through), with "Refuges" on.'],
    ['coverHide', 0.6, 0, 0.95, 0.05, 'Forest hides', 'How much nearer a watcher must be to see an animal in thick forest, with "Refuges" on.'],
    ['heal', 0.12, 0.005, 0.4, 0.005, 'Healing a day', 'The share of its health an animal with full healing wins back in a day and a third.'],
  ] },
  { id: 'hurt', label: 'Injuries', tip: 'What a blow leaves behind, by the weapon that struck. Injuries weaken; they seldom kill on the spot.', items: [
    ['injuryAt', 0.2, 0.02, 1, 0.01, 'A blow that always injures', 'A blow that takes this share of health always leaves an injury; lighter blows less often. Which injury depends on the weapon: horns, claws and teeth mostly bleed; a tail club mostly breaks bones.'],
    ['bleedDay', 0.04, 0, 0.5, 0.01, 'Bleeding', 'The share of its health a fresh wound from a middling blow drains in a day (twice as fast while it runs).'],
    ['clot', 0.5, 0.05, 1, 0.05, 'Clotting', 'How much of the bleeding stops each day, for an animal with middling healing.'],
    ['infectChance', 0.08, 0, 0.5, 0.01, 'Open wounds get infected', 'The chance each day that an open wound gets infected, for an animal with no immunity.'],
    ['fightOff', 0.6, 0.05, 1, 0.05, 'Fighting off infection', 'The chance each day that full immunity beats an infection back a step; otherwise it gets worse.'],
    ['feverDrain', 0.06, 0, 0.3, 0.01, 'Fever', 'The share of its health a bad infection drains in a day. It also slows the animal and spoils its eating.'],
    ['legYears', 0.5, 0.05, 2, 0.05, 'Broken leg: mends in', 'LIFE clock. Years a broken leg takes to mend, for an animal with middling healing.'],
    ['legSlow', 0.4, 0.1, 1, 0.05, 'Broken leg: speed', 'The share of its speed an animal keeps on a broken leg: it limps, falls behind the herd, and is easy prey.'],
    ['badHeal', 0.35, 0, 1, 0.05, 'Broken leg: mends badly', 'The chance a leg mends crooked and leaves a limp for life, for an animal with no healing trait.'],
    ['limpSlow', 0.8, 0.3, 1, 0.05, 'A lasting limp', 'The share of its speed an animal keeps for life after a leg mends badly.'],
    ['jawYears', 0.4, 0.05, 2, 0.05, 'Broken jaw: mends in', 'LIFE clock. Years a broken jaw takes to mend.'],
    ['jawEat', 0.2, 0.02, 1, 0.02, 'Broken jaw: eating', 'The share of its normal bite rate an animal manages with a broken jaw: unless food is plentiful, it starves.'],
    ['ribYears', 0.4, 0.05, 2, 0.05, 'Broken ribs: mend in', 'LIFE clock. Years broken ribs take to mend.'],
    ['ribWind', 0.4, 0.1, 1, 0.05, 'Broken ribs: breath', 'The share of its breath an animal keeps with broken ribs: it cannot run for long.'],
    ['loseWeapon', 0.01, 0, 0.2, 0.005, 'Horns and claws break', 'The chance, each blow, that a horn, spike or claw breaks off. They never regrow (teeth do).'],
    ['lostWeapon', 0.65, 0.2, 1, 0.05, 'A broken horn or claw', 'The share of its blow an animal keeps after losing a horn, spike or claw.'],
  ] },
  { id: 'sick', label: 'Sickness', tip: 'One catching sickness. A crowd is where it starts and where it runs.', items: [
    ['spark', 0, 0, 0.1, 0.001, 'It starts in a crowd', 'The chance in a year that the sickness starts from nowhere in any one animal of a big crowd (far less in a small group, none in a loner). The happy world: 0, no sickness (the old lab: 0.004). Turning it on is a step on the ladder.'],
    ['catchChance', 5, 0, 20, 0.1, 'Catching it', 'LIFE clock. How often in a year it is caught from each sick animal close by, with no immunity (counted each twentieth of a year).'],
    ['crossKind', 0.2, 0, 1, 0.05, 'Between species', 'How easily it passes to another species, against its own.'],
    ['wetSpread', 0.6, 0, 2, 0.05, 'Wet season', 'How much faster it passes at the height of the wet season.'],
    ['waterCatch', 0.25, 0, 1, 0.01, 'Dirty water', 'The chance, each drink, of catching it from water the sick have drunk at.'],
    ['carcassCatch', 0.25, 0, 1, 0.01, 'Sick carcasses', 'The chance, each meal, of catching it from the carcass of an animal that died sick.'],
    ['immuneBlock', 0.7, 0, 1, 0.05, 'Immunity blocks it', 'How much of the chance of catching it full immunity takes away.'],
    ['sickYears', 0.25, 0.05, 1, 0.05, 'Time sick', 'LIFE clock. Years it lasts in an animal with middling immunity.'],
    ['sickHarm', 1.2, 0, 6, 0.1, 'Harm a year', 'LIFE clock. The share of its health the sickness drains in a year from an animal with middling immunity (counted each twentieth of a year).'],
    ['sickSlow', 0.75, 0.2, 1, 0.05, 'Sick: speed', 'The share of its speed a sick animal keeps.'],
    ['sickEat', 0.7, 0.2, 1, 0.05, 'Sick: eating', 'The share of its bite rate a sick animal keeps.'],
    ['immuneYears', 2, 0, 20, 0.5, 'Immune afterwards', 'Years a survivor cannot catch it again.'],
  ] },
  { id: 'worms', label: 'Parasites', tip: 'Worms picked up from ground where animals crowd and stay.', items: [
    ['wormGain', 0, 0, 10, 0.1, 'Picking them up', 'LIFE clock. How fast the load builds in a year on badly fouled ground, with no immunity (a full load is 1). The happy world: 0, no parasites (the old lab: 1.6 a year). Turning it on is a step on the ladder.'],
    ['dungFull', 30, 1, 200, 1, 'Fouled ground', 'How many animal-twentieths of a year in one cell make its ground as foul as it gets (a 400 kg animal counts as one; bigger ones more).'],
    ['dungFade', 3, 0.4, 16, 0.1, 'Ground cleans itself', 'LIFE clock. The share of the fouling that goes in a year in the wet season (faster in the dry season\'s sun), counted each twentieth of a year.'],
    ['wormBlock', 0.7, 0, 1, 0.05, 'Immunity blocks them', 'How much of the pick-up full immunity prevents.'],
    ['wormClear', 1, 0, 10, 0.1, 'Shedding them', 'LIFE clock. The share of its load an animal with good immunity sheds in a year.'],
    ['wormShare', 0.3, 0, 0.8, 0.05, 'Their share of every meal', 'The share of each meal a full load of parasites takes.'],
    ['wormSlow', 0.2, 0, 0.6, 0.05, 'They slow their host', 'How much slower a full load makes an animal.'],
  ] },
];
// (THE FAMILY RULE, the real-time lab: how many of a kind of this adult weight, never fewer than 2)
export const familyOf = (adultKg, T) => Math.max(2, Math.round(T.familyN * Math.pow(Math.max(0.05, adultKg) / 1000, -T.familyPower)));
export const tableWith = (over) => { const T = {}; for (const g of TABLE) for (const it of g.items) T[it[0]] = it[1]; return Object.assign(T, over || {}); };

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const MASS_SMALL = 0.1, MASS_BIG = 40000;   // the size trait runs from 100 g to 40 tonnes, evenly in "times bigger"
export const sizeFor = (kg) => Math.log(kg / MASS_SMALL) / Math.log(MASS_BIG / MASS_SMALL);

// ---- the rules ----
// (its weight part way through growing up, `grow` 0 at hatching to 1 full grown: it puts on weight in step with what
// a body its size can eat, weight to the power 0.75, which is how real animals grow)
export const massAt = (hatch, adult, grow) => { const a = Math.sqrt(Math.sqrt(hatch)), b = Math.sqrt(Math.sqrt(adult)), r = a + (b - a) * (grow < 1 ? grow : 1); return r * r * r * r; };
// (adult weight in kg: the size trait, and a slow grower ends up a little heavier)
export const adultMass = (g, T) => MASS_SMALL * Math.pow(MASS_BIG / MASS_SMALL, g[G.size]) * (1 + T.growBonus * (g[G.growTime] - 0.5));
// (the fastest a land animal of this weight could run, km/h: a real curve, quickest near 100 kg, slower for giants)
export const fastestFor = (kg) => 25.5 * Math.pow(kg, 0.26) * (1 - Math.exp(-22 * Math.pow(kg, -0.6)));
export const brainOf = (g) => 0.5 * g[G.intelligence] + 0.2 * g[G.memory] + 0.075 * (g[G.daySight] + g[G.nightSight] + g[G.smell] + g[G.hearing]);
// (how fast the whole body runs: 1 is plain; fast healing speeds it, saving water and a long life slow it)
export const paceOf = (g, T) => clamp(1 + T.healPace * g[G.healing] - T.thriftSlow * g[G.thrift] - T.longLifeSlow * g[G.lifespan], 0.4, 2);
// (what the extras add to food at rest: 1 is a plain animal)
export const upkeepOf = (g, T) => 1 + T.armourFood * g[G.armour] + T.attackFood * g[G.attack] + T.muscleFood * (g[G.speed] + g[G.stamina]) / 2
  + T.brainFood * brainOf(g) + T.gutFood * g[G.digestion] + T.immuneFood * g[G.immunity] + T.displayFood * g[G.display] + T.reachFood * g[G.reach] + T.patrolFood * g[G.territory];
// (extra weight carried on top of the body's own, as a share of it; the fat an animal is carrying right now is added to this)
export const loadOf = (g, T) => T.armourWeight * g[G.armour] + T.weaponWeight * g[G.attack] + T.gutWeight * g[G.digestion] + T.reachWeight * g[G.reach];
export const restFood = (kg, g, T) => T.restFood * Math.pow(kg, T.restPower) * upkeepOf(g, T) * paceOf(g, T);                       // a day
// (round two: a meat eater burns "Hunters burn less" of it, the game's maker's fat and happy hunters)
export const restFoodOf = (kg, g, T, meat) => restFood(kg, g, T) * (meat ? T.restMeat : 1);
// (an easy walk in metres a second: about the same for every size, as real animals' are; never more than most of its top speed)
export const walkOf = (kg, T, vtop) => Math.min(0.85 * vtop, T.walkSpeed * Math.pow(Math.max(0.05, kg) / 1000, -0.02));
// (how hard it is running: 0 at a walk or slower, 1 flat out)
export const effortOf = (v, walk, vtop) => (v <= walk ? 0 : (v - walk) / (vtop - walk));
// (kcal a second of the run to move at v metres a second: its real cost a metre, counted the day clock's multiple)
export const moveFood = (kg, load, v, vtop, T, walk = walkOf(kg, T, vtop)) => { const e = effortOf(v, walk, vtop); return T.moveFood * DAYX * Math.pow(kg * (1 + load), T.movePower) * v * (1 + T.sprintExtra * e * e); };
// (top speed in metres a second)
export const topSpeed = (kg, g, T, fatShare = 0, grow = 1) => fastestFor(kg) / 3.6 * (T.speedFloor + (T.speedBest - T.speedFloor) * g[G.speed]) / (1 + T.loadSlow * (loadOf(g, T) + fatShare)) * Math.pow(paceOf(g, T), T.pacePower)
  * (T.youngSlow + (1 - T.youngSlow) * (grow < 1 ? grow : 1));
export const turnRate = (kg, g, T) => 0.56 / (1 + T.reachTurn * g[G.reach]) * Math.pow(100 / Math.max(1, kg), 0.08);                // radians a second
export const reservesOf = (kg, g, T) => kg * (T.fatBase + T.fatMost * g[G.fat]) * T.fatFood;                                        // food it can carry
export const fatShareOf = (g, T) => T.fatBase + T.fatMost * g[G.fat];                                                              // full reserves, as a share of body weight
export const growYears = (adultKg, g, T) => T.growYears * Math.pow(adultKg, T.growPower)
  * (1 + T.growBrain * brainOf(g) + T.growImmune * g[G.immunity] + T.growAttack * g[G.attack] + T.growArmour * g[G.armour]) * (0.6 + 0.8 * g[G.growTime]) / paceOf(g, T);
// (the real-time lab: its GROWN life, its breeding years; its whole span is growing up and this)
export const lifeYears = (adultKg, g, T) => T.lifeYears * Math.pow(adultKg, T.lifePower) * (0.6 + 0.8 * g[G.lifespan]);
// (a clutch: how many eggs, the weight of the lot, what each hatchling weighs, what it costs the mother in food)
export function clutchOf(adultKg, g, T) {
  // (round two, "A tonne's clutch": real numbers by body size, the gene moving it up to 40% either way; at 0 the old rule)
  const n = T.clutchTonne > 0 ? Math.max(1, Math.round(T.clutchTonne * Math.pow(Math.max(0.05, adultKg) / 1000, T.clutchPower) * (0.6 + 0.8 * g[G.clutch]))) : Math.max(1, Math.round(1 + g[G.clutch] * (T.clutchMost - 1)));
  const kg = T.clutchWeight * Math.pow(adultKg, 0.75) * (1 - T.brainClutch * g[G.intelligence]);
  return { n, kg, each: Math.min(adultKg * 0.2, kg / Math.pow(n, T.clutchSplit)), food: kg * T.eggFood };
}
// (how much sooner it overheats: 0 a bare, light animal)
export const heatHold = (kg, g, T) => (T.heatArmour * g[G.armour] + T.heatInsul * g[G.insulation]) * Math.pow(Math.max(1, kg) / 1000, T.heatSize);
// (extra food a day when it is `cold` (0..1): a thin coat and a small body pay the most)
export const coldFood = (kg, g, T, cold) => restFood(kg, g, T) * T.coldFood * cold * (1 - g[G.insulation]) * clamp(Math.pow(100 / Math.max(0.05, kg), 0.2), 0.4, 2.5);
// (how far it sees a plain 100 kg animal in the open, in map units, by how light it is: 0 night .. 1 day)
export const sightOf = (g, T, light) => T.sight * (0.08 + 0.92 * (g[G.daySight] * light * (1 - T.glare * g[G.nightSight]) + g[G.nightSight] * (1 - light)));
export const hearingOf = (g, T) => T.hear * g[G.hearing];
export const smellOf = (g, T) => T.smell * g[G.smell];
// (how far off IT is seen, as a multiple: big and showy carry far, camouflage hides)
export const seenOf = (kg, g, T) => Math.pow(Math.max(0.05, kg) / 100, T.sizeSeen) * (1 + T.displaySeen * g[G.display]) * (1 - T.camoHide * g[G.camouflage]);
export const displayOf = (g, T) => g[G.display] * (1 - T.camoDull * g[G.camouflage]);                                               // what a mate sees
// (the share of its feeding time it keeps, after startling, false alarms and following smells)
export const attentionOf = (g, T) => 1 - Math.min(0.7, T.startle * g[G.hearing] + T.falseAlarm * g[G.caution] * (1 - T.learnCalm * g[G.intelligence]) + T.distract * g[G.smell]);
export const digestOf = (g, T) => T.digestBase + T.digestGain * g[G.digestion];
// (what it gets from one kind of food: `main` its species' own share of that food, `stretch` what a wide diet can add)
export const dietOf = (main, stretch, g, T) => main * (1 - T.generalistLoss * g[G.dietRange]) + stretch * g[G.dietRange] * T.generalistGain;
export const waterUse = (g, T) => T.waterUse * (1 - T.thriftSave * g[G.thrift]);                                                    // share of a full drink, a day
export const biteRate = (kg, T) => T.bite * Math.pow(kg, 0.75);                                                                     // kg a real minute at plenty
export const meatRate = (kg, T) => T.meatBite * Math.pow(kg, 0.75);                                                                 // kg of meat a real minute
export const litresDay = (kg, T) => T.waterDay * Math.pow(Math.max(0.05, kg), 0.75);                                                // litres of water a day
// (a full drink's share it swallows a second of the run: real gulps, counted the day clock's multiple, against a full drink)
export const drinkRate = (T) => T.drink / 60 * DAYX * T.waterUse / T.waterDay;
// (how high it can browse, in metres, and so how much of the shrubs and the high leaves it can get at)
export const heightOf = (kg, g) => 0.25 * Math.pow(kg, 0.33) * (0.5 + 1.5 * g[G.reach]);
export const shrubReach = (h) => smooth(0.3, 1.1, h);
export const highReach = (h) => smooth(3.5, 7, h);
export const careShare = (g, T) => T.careFeed * g[G.care];
// (WATER FROM FOOD. A food that is `wet` water by weight carries wet / (1 - wet) kg of water with each dry kg; a body
// needs `waterPerFood` kg of water for each dry kg it eats. The share of its water need that eating covers:)
export const waterFromFood = (wet, T) => { const k = wet / (1 - wet) / T.waterPerFood; return k > 1 ? 1 : k; };
// (how wet the plants are: lush in the rains, the low plants parched in the dry season, the leaves of shrubs and trees less so)
export const leafWater = (wetNow, T) => T.dryLeaf + (T.wetLeaf - T.dryLeaf) * wetNow;
export const browseWater = (wetNow, T) => T.dryBrowse + (T.wetLeaf - T.dryBrowse) * wetNow;

// ---- everything about one body in one go (what the lab's species sheet shows; the simulation keeps the same numbers on each animal) ----
export function bodyOf(g, T, kg, meat = false) {
  const adult = adultMass(g, T), m = kg == null ? adult : kg, vtop = topSpeed(m, g, T, fatShareOf(g, T) * 0.5), walk = walkOf(m, T, vtop), c = clutchOf(adult, g, T);
  return {
    adult, kg: m, rest: restFoodOf(m, g, T, meat), walk, walkDay: moveFood(m, loadOf(g, T) + fatShareOf(g, T) * 0.5, walk, vtop, T, walk) * DAY_SECS, sprintSec: moveFood(m, loadOf(g, T) + fatShareOf(g, T) * 0.5, vtop, vtop, T, walk),
    vtop, kmh: vtop * 3.6, reserves: reservesOf(m, g, T), growYears: growYears(adult, g, T), lifeYears: growYears(adult, g, T) + lifeYears(adult, g, T), grownYears: lifeYears(adult, g, T), clutch: c, litres: litresDay(m, T),
    height: heightOf(m, g), attention: attentionOf(g, T), heat: heatHold(m, g, T), pace: paceOf(g, T), upkeep: upkeepOf(g, T),
  };
}
