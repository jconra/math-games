// THE SPECIES, AS DATA. A species is a record: a starting value for each of the 30 traits (every animal starts within
// `spread` of it), what it eats, its weapon (which decides the injury it deals), and how it is drawn. Adding a species
// is adding a record here; nothing else in the lab knows any species by name.
// Six are switched on at the start: the design's four (Runner, Three-horn, Raptor, Tyrant) and, since round two's
// batches, the Duck-bill and the Dome-head, which give the tyrant prey of its size: with them it lasted 50 years in 72 to
// 89% of runs against 22 to 39% without. The rest can be added from the lab.
//   g: the 30 traits in traits.js's order:
//     size armour attack speed stamina reach fat insulation | daySight nightSight smell hearing camouflage |
//     intelligence memory boldness caution herding territory | immunity healing | dietRange digestion thrift |
//     clutch care growTime lifespan display defence roaming safePrey (round twelve: safePrey, a hunter's taste for prey that cannot hurt it)
//   eats: how much it gets from each food it lives on (1: all a gut can); stretch: foods a wide diet range adds
//   foods: low (low plants, seeds), shrub, high (high leaves), insects, fish, carrion, meat (animals it kills), eggs
//   look: [neck, legs, tail, head, skin colour, skin lightness, pattern] and how the body is drawn
//   start: how many a run starts with on the standard map; group: how many to a herd or pack at the start
//   guard: (round seven) the share of a blow on its front its armour turns ("Blows by angle"); growFast: how much sooner it grows
//   up with "Runners grow up fast"
//   buff: (round seven) genes a kind is given more of when its "fight back" number in the cost table is above 0
//   usual: (round six) how many there usually are once a run has settled on the standard map at full scale (the lab's
//   defaults as the game's maker set them after round five, 18 runs of 50 years, from year 10); a run at a smaller scale
//   starts with that share of half of this, and the balancing hands measure "few" against it
//   (the real-time lab: how many of each kind a run starts with is its family, by its adult weight: costs.js familyOf. The game's
//   maker: "My list of family sizes was just examples. Big dinos get smaller families, smaller dinos get more.")
//   family: (round twelve) a usual family of its own, in place of the weight rule's (the lab's "Starts with" shows it):
//   only the giant turtle has one, a plant and jellyfish eater kept as many as a mid-size plant eater, not as few as a hunter
//   front, frontArc: (the real-time lab, his armour rule) the share of a blow on its guarded front arc that it stops, and
//   how wide that arc is in degrees: the three-horn's frill and horns (the dome-head's dome is in the cost table)
import { NT, NG, G } from './traits.js?v=20';
import { sizeFor, tableWith } from './costs.js?v=20';
import { weightOf } from './real.js?v=20';

// what each weapon does when it lands (shares of the hits that leave each injury), and whether it can be lost for good
// (horns, spikes and claws never regrow; teeth do: dinosaurs replaced their teeth all their lives)
export const WEAPONS = {
  kick: { name: 'a kick', deals: { ribs: 0.3, jaw: 0.15 }, lost: false },
  horns: { name: 'horns', deals: { bleed: 0.8, ribs: 0.15 }, lost: true, one: 'horn' },
  claws: { name: 'claws', deals: { bleed: 0.9 }, lost: true, one: 'claw' },
  teeth: { name: 'teeth', deals: { bleed: 0.8 }, lost: false },
  bigbite: { name: 'a huge bite', deals: { bleed: 0.5, leg: 0.2, ribs: 0.25, jaw: 0.05 }, lost: false },
  // (round nine: `tail`, a weapon on the tail: with "Tail weapons strike behind" its owner turns its back on what it fights and swings)
  club: { name: 'a tail club', deals: { leg: 0.55, jaw: 0.15, ribs: 0.25 }, lost: false, tail: true },
  spikes: { name: 'tail spikes', deals: { bleed: 0.7, leg: 0.2 }, lost: true, one: 'tail spike', tail: true },
  tailwhip: { name: 'a tail lash', deals: { ribs: 0.6, leg: 0.2 }, lost: false, tail: true },
  headbutt: { name: 'a head-butt', deals: { ribs: 0.5, jaw: 0.25 }, lost: false },
  beak: { name: 'a beak', deals: { bleed: 0.5 }, lost: false },
};

const kg = sizeFor;
export const SPECIES = [
  { id: 'runner', name: 'Runner', like: 'a small fast plant eater, like Gallimimus', on: true, start: 420, usual: 319, meat: false,
    way: 'Many young, quick to grow, escapes by speed.',
    real: 'Gallimimus', forms: [['Gallimimus', 1]],
    g: [kg(weightOf('Gallimimus')), .03, .15, .90, .80, .35, .25, .30, .75, .20, .35, .60, .35, .35, .40, .15, .75, .80, .05, .45, .45, .35, .50, .40, .60, .20, .30, .40, .40, .15, .50, .50],
    eats: { low: 1, shrub: 0.2 }, stretch: { insects: 0.6, shrub: 0.5 }, weapon: 'kick',
    growFast: 0.4,   // (round seven, "Runners grow up fast": at 1 it grows up in 60% of the time; its defence is speed)
    look: [.70, .80, .60, .25, .14, .80, .20], shape: { legs: 2, body: 0.30 } },
  { id: 'horned', name: 'Three-horn', like: 'a big armoured horned plant eater, like Triceratops', on: true, start: 110, usual: 801, meat: false,
    way: 'Few young, horns and a frill, stands and fights.',
    real: 'Triceratops', forms: [['Triceratops', 1]],
    g: [kg(weightOf('Triceratops')), .45, .60, .40, .45, .20, .45, .10, .55, .15, .50, .45, .15, .30, .40, .80, .30, .40, .20, .50, .50, .30, .65, .45, .30, .50, .50, .55, .55, .80, .50, .50],
    eats: { low: 0.6, shrub: 1 }, stretch: { high: 0.4 }, weapon: 'horns',
    guard: 0.8,   // (round seven, "Blows by angle": its frill and horns turn this share of a blow that lands on its front)
    healthT: 'hornHealth',   // (round two: its health a number in the cost table, "A three-horn's health")
    front: 0.8, frontArc: 100,   // (the real-time lab, his armour rule: its frill and horns stop 80% of a blow on its front 100 degrees, always)
    look: [.20, .35, .40, .85, .08, .52, .25], shape: { legs: 4, body: 0.46, frill: true, horns: 3 } },
  { id: 'raptor', name: 'Raptor', like: 'a pack hunter, like Deinonychus', on: true, start: 48, usual: 194, group: 8, meat: true,
    way: 'Hunts small and young animals in packs: fast and clever.',
    real: 'Deinonychus', forms: [['Deinonychus', 0.6], ['Coelophysis', 0.4]],
    g: [kg(weightOf('Deinonychus')), .05, .60, .75, .85, .10, .50, .55, .70, .45, .60, .60, .50, .65, .60, .60, .40, .80, .45, .45, .50, .25, .55, .40, .25, .55, .40, .45, .35, .50, .50, .45],
    eats: { meat: 1, carrion: 0.3, insects: 0.2 }, stretch: { eggs: 0.6, fish: 0.3 }, weapon: 'claws',
    runT: 'raptorSpeed', restT: 'restRaptor',   // (round nine: its own share of food at rest, "Raptors burn less")
    look: [.40, .60, .70, .45, .01, .44, .60], shape: { legs: 2, body: 0.28, feathers: true } },
  { id: 'tyrant', name: 'Tyrant', like: 'a big predator, like T. rex', on: true, start: 24, usual: 100, group: 4, meat: true,
    way: 'Huge food need, few young, rare. Takes big animals and carcasses.',
    real: 'Tyrannosaurus', forms: [['Tyrannosaurus', 0.6], ['Giganotosaurus', 0.4]],
    g: [kg(weightOf('Tyrannosaurus')), .25, .90, .70, .40, .15, .40, .15, .70, .30, .85, .45, .20, .45, .50, .85, .15, .15, .70, .50, .55, .35, .60, .45, .25, .60, .60, .60, .30, .60, .50, .30],
    eats: { meat: 1, carrion: 1, insects: 0.3 }, stretch: { fish: 0.3 }, weapon: 'bigbite',
    restT: 'restTyrant',   // (round nine: its own share of food at rest, "Tyrants burn less": the game's maker, "just make the Rex more hungry")
    look: [.30, .55, .65, .90, .74, .24, .45], shape: { legs: 2, body: 0.36 } },
  { id: 'longneck', name: 'Long-neck', like: 'a long-necked browser, a sauropod', on: true, start: 30, meat: false,
    way: 'Browses the high leaves. Too big to hunt when grown; its young are prey.',
    real: 'Brachiosaurus', forms: [['Brachiosaurus', 0.6], ['Diplodocus', 0.4]],
    g: [kg(weightOf('Brachiosaurus')), .25, .45, .25, .35, .95, .50, .05, .50, .15, .40, .35, .05, .15, .35, .50, .30, .70, .05, .50, .45, .25, .75, .50, .70, .05, .70, .75, .15, .20, .50, .50],
    eats: { high: 1, shrub: 0.5 }, stretch: { low: 0.3 }, weapon: 'tailwhip',
    look: [1.0, .60, .95, .10, .55, .55, .10], shape: { legs: 4, body: 0.40 } },
  // (round nine, THE NEXT NEW KINDS, the game's maker's order: "club-tail and plate-back". Real numbers, by the cost rules as the other
  // kinds': the Club-tail grown about 6 tonnes and 8 m nose to tail (a real Ankylosaurus 4.8 to 8 t, 6 to 8 m), the Plate-back about 4
  // tonnes and 8 m (a real Stegosaurus stenops 3.5 to 5 t, 6.5 to 9 m); food, growing up, life, eggs and family all by the rules (Species
  // window). Armour by his rule, "Only like an ankylosaurus will have good armor values all the way around": the club-tail's Armour 0.95
  // stops about 70% of a blow from any side once grown; the plate-back's plates guard its back, not its flanks, so Armour 0.3 stops about
  // 28% (a three-horn's flank 40%, a tyrant's 25%, a small grown body 15%). Their weapons are on the tail: the club breaks bones, the
  // spikes stab and can break off ("Tail weapons strike behind": they turn their backs on what they fight, as real ones must have)
  // Measured (round nine, "Tyrants burn less" 0.7): all eight kinds kept in 53 of 54 fifty-year runs (the six alone: 54 of 54); the
  // new browsers starve no one (every plant eater's food stays 1.09-1.13 of its need); the tyrants then eat more carrion, kill less
  { id: 'clubtail', name: 'Club-tail', like: 'an armoured tank, like Ankylosaurus', on: true, start: 60, meat: false,
    way: 'Slow, armoured all over, with a tail club that breaks bones.',
    real: 'Ankylosaurus', forms: [['Ankylosaurus', 1]],
    g: [kg(weightOf('Ankylosaurus')), .95, .65, .20, .30, .05, .40, .10, .40, .15, .55, .40, .30, .15, .30, .70, .30, .20, .15, .50, .50, .30, .65, .50, .30, .20, .50, .55, .15, .50, .50, .50],
    eats: { low: 1, shrub: 0.4 }, stretch: {}, weapon: 'club',
    look: [.10, .25, .45, .50, .12, .45, .15], shape: { legs: 4, body: 0.56, club: true, studs: true } },
  { id: 'plateback', name: 'Plate-back', like: 'a plated browser, like Stegosaurus', on: true, start: 60, meat: false,
    way: 'Shrub browser with plates along its back and a spiked tail.',
    real: 'Stegosaurus', forms: [['Stegosaurus', 1]],
    g: [kg(weightOf('Stegosaurus')), .30, .65, .25, .30, .25, .40, .10, .45, .15, .45, .35, .15, .10, .25, .65, .30, .35, .10, .45, .45, .30, .65, .45, .35, .15, .50, .50, .65, .40, .50, .50],
    eats: { shrub: 1, low: 0.6 }, stretch: { high: 0.2 }, weapon: 'spikes',
    look: [.25, .35, .65, .15, .25, .45, .35], shape: { legs: 4, body: 0.44, plates: true, spikes: true } },
  { id: 'duckbill', name: 'Duck-bill', like: 'a duck-billed herd animal, a hadrosaur', on: true, start: 120, usual: 474, meat: false,
    way: 'Big herds and loud warning calls; eats most plants.',
    real: 'Parasaurolophus', forms: [['Parasaurolophus', 0.35], ['Corythosaurus', 0.3], ['Edmontosaurus', 0.2], ['Ouranosaurus', 0.15]],
    g: [kg(weightOf('Parasaurolophus')), .10, .20, .55, .55, .50, .40, .10, .60, .20, .50, .85, .15, .35, .45, .20, .65, .95, .05, .40, .45, .50, .70, .40, .60, .60, .45, .50, .60, .50, .50, .50],
    eats: { low: 0.8, shrub: 0.9, high: 0.5 }, stretch: {}, weapon: 'kick',
    look: [.45, .50, .65, .45, .09, .55, .50], shape: { legs: 4, body: 0.38, crest: true } },
  { id: 'domehead', name: 'Dome-head', like: 'a dome-headed plant eater, a pachycephalosaur', on: true, start: 120, usual: 390, meat: false,
    way: 'Low plants; butts heads over mates and ground.',
    real: 'Pachycephalosaurus', forms: [['Pachycephalosaurus', 1]],
    g: [kg(weightOf('Pachycephalosaurus')), .25, .45, .60, .50, .20, .30, .25, .65, .20, .45, .55, .30, .30, .35, .65, .45, .50, .45, .45, .50, .40, .50, .40, .40, .30, .40, .45, .60, .50, .50, .50],
    eats: { low: 1, shrub: 0.5 }, stretch: { insects: 0.5 }, weapon: 'headbutt',
    // (round seven, "Dome-heads fight back" in the cost table: what the game's maker's "more brutal attack or better defense" adds to its genes at 1)
    buff: { attack: 0.25, armour: 0.2, boldness: 0.2 },
    guard: 0.7,   // (round seven, "Blows by angle": the dome turns this share of a blow that lands on its front)
    // (round eight: the dome's armour and its guard on the front are numbers in the cost table, "The dome")
    buffT: { armour: 'domeArmour' }, guardT: 'domeGuard', dome: true,
    look: [.35, .60, .55, .55, .93, .45, .30], shape: { legs: 2, body: 0.34, dome: true } },
  // (round eight, THE FIRST NEW KIND, tried as a default and left off. Its numbers by the cost rules, as the other kinds': grown about
  // 2.8 kg and 1.4 m nose to tail (a real Compsognathus 1 to 3 kg, about 1 to 1.3 m), burns about 150 kcal a day at rest (as a hunter,
  // "Hunters burn less"), grown in a fifth of a year (most of a day), a grown life of about 3.3 years, 11 eggs of about 50 g, a family
  // of 15 by the family rule. It eats carcasses (only one something bigger has opened, past "Opening a carcass": 30 times its weight),
  // insects and eggs (round eight: a raider now eats at its own bite, raidNest), and now and then a hatchling. Switched on as written it
  // lasted 50 years in 12 of 18 runs; the best of its own numbers tried (camouflage 0.85, nightSight 0.15) in 28 of 36; the six kinds
  // alone keep every kind in 52 of 54 on the same seeds. Raptor packs run whole groups down: a 3 kg animal is as sure a catch as any and
  // as good a meal for its trouble, and none of its own numbers (hiding colours, sleeping by night, caution, herding, more eggs) changed
  // that enough. So it stays off until the game's maker chooses a way (SM/ECOSYSTEM_RT8.md); ?kind.scavenger=1 starts a run with it)
  // (round eleven, the game's maker: "And putting some more species in the dino lab?": the seven kinds below and the long-neck
  // switched on, at their real sizes. Changed to keep them: the scavenger eats insects and carcasses but no longer raids
  // nests (scavengers broke a family of small mammals' every egg), is harder to see (Camouflage 0.8, was 0.55), warier
  // (Caution 0.85, was 0.7) and lays smaller clutches (Clutch 0.45, was 0.65: one season's young all one age died together);
  // the egg thief eats low plants and shrubs too (it went hungry on eggs and insects) and is harder to see and warier (0.6
  // and 0.7, were 0.4 and 0.55); the fisher lives on fish, carcasses and hunting only when hungry (it lived on carcasses and
  // died fighting tyrants over them); the mid hunter hunts first and eats carcasses when hungry (it lived on carcasses and
  // fought the tyrants over them: kept in 3 of 18 runs, now 11 of 18). The little scavenger and the egg thief still died out
  // in most runs (raptors take them, and they breed too slowly to make it up), so these two start OFF: the Real-time lab's
  // switch "whether a new run starts with this species", or ?kind.scavenger=1&kind.eggthief=1 on either lab, puts them back.
  // ECOSYSTEM_RT11.md has the runs)
  { id: 'scavenger', name: 'Little scavenger', like: 'a tiny scavenger, like Compsognathus', on: true, small: true, runT: 'scavSpeed', start: 150, meat: true,
    way: 'Everywhere and tiny: insects and carcasses. Hard to see, quick to run.',
    real: 'Compsognathus', forms: [['Compsognathus', 1]],
    g: [kg(weightOf('Compsognathus')), .0, .25, .70, .50, .05, .20, .60, .65, .40, .80, .60, .80, .40, .40, .30, .85, .45, .05, .60, .50, .70, .50, .40, .45, .15, .25, .30, .25, .10, .50, .80],
    eats: { insects: 1, carrion: 0.6 }, stretch: { meat: 0.3 }, weapon: 'teeth',
    look: [.50, .65, .75, .30, .17, .50, .45], shape: { legs: 2, body: 0.26 } },
  { id: 'eggthief', name: 'Egg thief', like: 'a nest raider, like Oviraptor', on: true, small: true, start: 60, meat: true,
    way: 'Raids nests: a check on big clutches. Also plants and insects.',
    real: 'Oviraptor', forms: [['Oviraptor', 1]],
    g: [kg(weightOf('Oviraptor')), .05, .30, .70, .55, .15, .25, .60, .65, .45, .65, .55, .60, .55, .55, .40, .70, .35, .15, .50, .50, .65, .50, .40, .50, .75, .35, .40, .55, .70, .50, .80],
    eats: { eggs: 1, low: 1, shrub: 0.6, insects: 0.6 }, stretch: { carrion: 0.4 }, weapon: 'beak',
    look: [.50, .60, .55, .40, .62, .50, .35], shape: { legs: 2, body: 0.30, crest: true, feathers: true } },
  { id: 'fisher', name: 'Fisher', like: 'a fish eater, like Spinosaurus', on: true, start: 14, meat: true,
    way: 'Lives by the river and lakes on fish.',
    real: 'Spinosaurus', forms: [['Spinosaurus', 1]],
    g: [kg(weightOf('Spinosaurus')), .15, .70, .35, .40, .30, .40, .10, .60, .30, .50, .40, .25, .35, .45, .60, .25, .10, .55, .50, .50, .40, .55, .10, .30, .30, .55, .55, .50, .40, .50, .60],
    eats: { fish: 1 }, stretch: { carrion: 0.6, meat: 0.4 }, weapon: 'bigbite',
    look: [.45, .40, .75, .75, .50, .40, .30], shape: { legs: 2, body: 0.34, sail: true } },
  { id: 'midhunter', name: 'Mid hunter', like: 'a middle-sized predator, like Allosaurus', on: true, start: 18, meat: true,
    way: 'Between the raptors and the tyrant: takes middle-sized animals.',
    real: 'Allosaurus', forms: [['Allosaurus', 0.4], ['Albertosaurus', 0.2], ['Carnotaurus', 0.2], ['Ceratosaurus', 0.2]],
    g: [kg(weightOf('Allosaurus')), .10, .80, .60, .50, .15, .30, .15, .70, .30, .70, .50, .30, .45, .45, .75, .25, .40, .50, .50, .55, .30, .60, .40, .30, .30, .50, .50, .35, .50, .50, .60],
    eats: { meat: 1 }, stretch: { carrion: 0.7, insects: 0.3, fish: 0.2 }, weapon: 'bigbite',
    look: [.35, .55, .65, .75, .0, .36, .50], shape: { legs: 2, body: 0.33 } },
  { id: 'flyer', name: 'Flyer', like: 'a flying fish eater, a pterosaur', on: true, start: 40, meat: true, flies: true,
    way: 'Fishes the river and lakes, and crosses the map by air.',
    real: 'Pteranodon', forms: [['Pteranodon', 1]],
    g: [kg(weightOf('Pteranodon')), .0, .30, .75, .70, .10, .10, .50, .85, .15, .30, .45, .30, .45, .55, .30, .65, .55, .10, .45, .45, .30, .50, .40, .25, .50, .40, .50, .50, .40, .50, .80],
    eats: { fish: 1 }, stretch: { carrion: 0.5, insects: 0.5 }, weapon: 'beak',
    look: [.45, .20, .15, .70, .11, .72, .15], shape: { legs: 2, body: 0.22, wings: true } },
  { id: 'mammal', name: 'Small mammal', like: 'a small night mammal', on: true, start: 200, meat: false,
    way: 'Seeds and insects by night; food for small hunters.',
    real: 'Mammal', forms: [['Mammal', 1]],
    g: [kg(weightOf('Mammal')), .0, .10, .55, .45, .05, .30, .85, .25, .85, .80, .80, .65, .50, .50, .15, .80, .20, .20, .55, .50, .60, .55, .50, .35, .70, .15, .20, .15, .50, .50, .50],
    eats: { insects: 1, low: 0.5 }, stretch: { eggs: 0.4 }, weapon: 'teeth',
    look: [.15, .25, .60, .45, .07, .30, .10], shape: { legs: 4, body: 0.40, fur: true } },
];
// (round twelve, THE SEA. The game's maker: "Let's do them all", of putting his four swimmers into the Dino Lab's water. Four
// kinds that live only in the sea round the island (`sea`: sea.js moves them; nothing on land sees them, and they see nothing on
// land, so who lives on land is as before). Their genes start from the land kind nearest each in its way of life (a big hunter,
// a fish eater, an armoured slow plant eater, a middle hunter), with the few that differ in water set here; their weight is the
// real one (real.js WEIGHTS, each with its source) like every kind's. `swim`: how each swims, from real numbers where any are
// published (the sources are in real.js SWIM):
//   cruise, burst: metres a second at its cruising pace and flat out; turn: degrees a second it turns at cruising pace; dive:
//   seconds between breaths (0: a shark, which never breathes air); band: the depths it keeps to, metres under the surface;
//   young: how many young a mother has at once (a turtle's eggs, which she lays at the sea's edge); born: kg of one newborn;
//   live: born alive in the water (else hatched from eggs); takes: whom it hunts ('weak': only the young, the hurt and the very old)
const like = (id, set) => { const s = SPECIES.find((x) => x.id === id), g = s.g.slice(); for (const k in set) g[G[k]] = set[k]; return g; };
SPECIES.push(
  { id: 'mosasaur', name: 'Mosasaur', like: 'the sea\'s big hunter, Mosasaurus', on: true, sea: true, start: 4, meat: true,
    way: 'The sea\'s big hunter: fish, and now and then a young or weak swimmer. Lies in wait near the surface; comes up to breathe.',
    real: 'Mosasaurus', forms: [['Mosasaurus', 1]], g: like('tyrant', { herding: 0.1, territory: 0.3, care: 0.1, clutch: 0.3 }),
    eats: { fish: 1, meat: 0.8 }, stretch: { carrion: 0.4 }, weapon: 'bigbite',
    swim: { cruise: 1.2, burst: 7, turn: 25, dive: 900, band: [2, 25], young: 4, born: 160, live: true, takes: 'any' },
    look: [.30, .10, .80, .80, .58, .34, .30], shape: { legs: 0, body: 0.2 } },
  { id: 'plesio', name: 'Plesiosaur', like: 'a long-necked fish eater, Plesiosaurus', on: true, sea: true, start: 7, meat: true,
    way: 'Flies through the water on four flippers after fish; comes up to breathe.',
    real: 'Plesiosaurus', forms: [['Plesiosaurus', 1]], g: like('fisher', { herding: 0.55, care: 0.4, boldness: 0.3, caution: 0.6 }),
    eats: { fish: 1 }, stretch: {}, weapon: 'teeth',
    swim: { cruise: 1.5, burst: 4, turn: 40, dive: 600, band: [2, 20], young: 1, born: 22, live: true, takes: 'none' },
    look: [.90, .20, .20, .30, .55, .45, .20], shape: { legs: 4, body: 0.3 } },
  { id: 'turtle', name: 'Giant turtle', like: 'a giant sea turtle, Archelon', on: true, sea: true, start: 5, family: 10, meat: false,
    way: 'Slow and armoured: jellyfish in open water and the plants and shellfish of the shallow sea floor; comes up to breathe.',
    real: 'Archelon', forms: [['Archelon', 1]], g: like('clubtail', { armour: 0.9, care: 0, clutch: 0.9, herding: 0.2, speed: 0.2 }),
    eats: {}, stretch: {}, seaEats: { jelly: 1, weed: 0.7 }, weapon: 'beak',
    swim: { cruise: 0.7, burst: 2.5, turn: 35, dive: 600, band: [1, 15], young: 80, born: 0.05, live: false, takes: 'none' },
    look: [.20, .30, .10, .40, .30, .40, .40], shape: { legs: 4, body: 0.5 } },
  { id: 'shark', name: 'Shark', like: 'a big fast shark, Cretoxyrhina', on: true, sea: true, start: 5, meat: true,
    way: 'Never still: fish, and the young or weak of the others. Very fast in a short dash.',
    real: 'Cretoxyrhina', forms: [['Cretoxyrhina', 1]], g: like('midhunter', { herding: 0.1, care: 0, clutch: 0.5 }),
    eats: { fish: 1, meat: 0.8 }, stretch: { carrion: 0.5 }, weapon: 'teeth',
    swim: { cruise: 3.3, burst: 19, turn: 45, dive: 0, band: [2, 40], young: 6, born: 16.3, live: true, takes: 'weak' },
    look: [.10, .10, .60, .60, .60, .55, .10], shape: { legs: 0, body: 0.24 } },
);
// (round eleven, REAL SIZES: each kind's grown weight is the real animal's (real.js WEIGHTS, each with its source, for the length
// the size table picked), set through its size gene so that the grown weight (costs.js adultMass, which a slow grower's extra
// adds to) comes out at that weight with the cost table's own numbers; its length is then the real length (real.js lengthOf))
{ const gb = tableWith().growBonus; for (const sp of SPECIES) sp.g[0] = sizeFor(weightOf(sp.real) / (1 + gb * (sp.g[G.growTime] - 0.5))); }
export const SPREAD = 0.03;   // every starting animal is within this much of its species' value for each trait
export const kindIndex = (id) => SPECIES.findIndex((s) => s.id === id);
for (const s of SPECIES) { if (s.g.length !== NT) throw new Error('species ' + s.id + ' has ' + s.g.length + ' traits, not ' + NT); if (!WEAPONS[s.weapon]) throw new Error('no weapon ' + s.weapon); }
// (a species' own genes in full: its 30 traits and its 7 looks)
export function genesOf(s) { const g = new Float32Array(NG); for (let i = 0; i < NT; i++) g[i] = s.g[i]; for (let i = 0; i < NG - NT; i++) g[NT + i] = s.look[i]; return g; }
export { G };
