// THE 30 TRAITS every animal carries (the design's 29, and Defence of young, which the game's maker asked for as a gene
// of its own: "Will the young be fiercely protected? Maybe that should be a gene"), each a number from 0 to 1 passed on
// from both parents, and
// the 7 looks that show a group drifting (proportions, skin colour, pattern). What each trait gives and what it costs
// is written here in plain words for the lab's hover text; the costs themselves are worked out by costs.js from one
// table of numbers, never by a special case here.
//   [key, name, kind, what it gives, what it costs]
export const TRAITS = [
  ['size', 'Size', 'Body', 'Wins fights, fewer hunters can take it, reaches more food.', 'Far more food a day, slower to grow up, fewer young for its weight.'],
  ['armour', 'Armour', 'Body', 'Less damage from bites and horns.', 'Heavier: slower, more food, overheats sooner.'],
  ['attack', 'Attack', 'Body', 'More damage: takes bigger prey or drives off attackers.', 'Food to grow and carry it, slower to grow up.'],
  ['speed', 'Top speed', 'Body', 'Catches prey or escapes.', 'More muscle to feed at rest, and much more food when running.'],
  ['stamina', 'Stamina', 'Body', 'Runs or chases for longer.', 'More muscle: more food at rest.'],
  ['reach', 'Reach', 'Body', 'Browses shrubs and high leaves that others can\'t reach.', 'More food, a heavier neck to carry, slower to turn.'],
  ['fat', 'Fat stores', 'Body', 'Lives through famine and the dry season.', 'Heavier and slower while it carries them.'],
  ['insulation', 'Insulation', 'Body', 'Stands cold nights without burning extra food.', 'Overheats sooner in the heat.'],
  ['daySight', 'Day sight', 'Senses', 'Spots food, mates and danger farther off in daylight.', 'Food for the eyes and brain.'],
  ['nightSight', 'Night sight', 'Senses', 'Sees, feeds and hunts after dark.', 'Glare: weaker sight in bright daylight; food for the brain.'],
  ['smell', 'Smell', 'Senses', 'Finds food, carcasses and mates out of sight, day or night.', 'Food for the brain; distracted by every smell (less time feeding).'],
  ['hearing', 'Hearing', 'Senses', 'Hears danger moving in the dark and the forest.', 'Startles at harmless noise (less time feeding).'],
  ['camouflage', 'Camouflage', 'Senses', 'Harder to spot.', 'A duller display: fewer mates.'],
  ['intelligence', 'Intelligence', 'Mind', 'Learns what worked and what hurt, judges prey better, hunts better as a pack, wastes less time on false alarms.', 'The most food for the brain of all, the slowest to grow up, fewer young.'],
  ['memory', 'Memory', 'Mind', 'Remembers where water and food were and where danger was, for longer.', 'Food for the brain, slower to grow up.'],
  ['boldness', 'Boldness', 'Mind', 'Stands and fights; a hunter takes on bigger prey.', 'More injuries.'],
  ['caution', 'Caution', 'Mind', 'Flees sooner, from farther off.', 'Loses feeding time to false alarms.'],
  ['herding', 'Herd or pack instinct', 'Mind', 'Safety in numbers: more eyes, shared alarms; packs take bigger prey and share it.', 'Shares its food, and sickness and parasites spread faster in a crowd.'],
  ['territory', 'Territory', 'Mind', 'Keeps rivals off its own feeding ground.', 'Fights, and food burned patrolling.'],
  ['immunity', 'Immunity', 'Health', 'Fights off sickness, parasites and infected wounds.', 'Food to run it; slower to grow up.'],
  ['healing', 'Healing', 'Health', 'Wounds and broken bones mend faster.', 'A faster body: more food every day.'],
  ['dietRange', 'Diet range', 'Food', 'Eats more kinds of food.', 'Gets less from each.'],
  ['digestion', 'Digestion', 'Food', 'More from every meal.', 'A bigger gut: heavier, slower, more to feed.'],
  ['thrift', 'Water saving', 'Food', 'Goes longer between drinks.', 'A slower body: slower to run, grow and heal.'],
  ['clutch', 'Clutch size', 'Life', 'More young at once.', 'Smaller, weaker young: the eggs share one budget.'],
  ['care', 'Parental care', 'Life', 'Guards the nest and the young, and feeds them: far more survive.', 'The parent feeds less and stands its ground instead of fleeing.'],
  ['growTime', 'Time to grow up', 'Life', 'Bigger, stronger adults.', 'Longer as an easy target, fewer generations.'],
  ['lifespan', 'Lifespan', 'Life', 'More breeding seasons.', 'A slower body: slower to run, grow and heal.'],
  ['display', 'Display', 'Life', 'Wins mates.', 'Seen by hunters from farther off; food to grow it.'],
  ['defence', 'Defence of young', 'Life', 'A parent with young at its side turns on whatever threatens them, from farther off the fiercer it is, even when it could have run; hunters think twice about young with such a parent near.', 'Wounded and dead parents: it takes the blows a meeker parent runs from.'],  ['roaming', 'Roaming', 'Mind', 'Leaves thinning ground sooner, looks and strikes out farther for better, and settles farther from where it hatched; herd mates follow a roamer that sets off for new ground.', 'Food burned walking, time not feeding, and being far from water and from the herd\'s eyes.'],
  // (round twelve, the game's maker: "Maybe preferences for certain groups of food needs to be in dino genetics": a hunter's taste for prey that
  // cannot hurt it, taken from its parents with a small change, as every gene)
  ['safePrey', 'Taste for safe prey', 'Mind', 'A hunter passes over prey that could hurt it (a horned or armed grown animal that stands and fights) for prey that cannot: fewer wounds and deaths on the hunt.', 'Leaves the big meals that fight back to others: hungrier when only those are near.'],
];
//   [key, name, what it shows]
export const LOOKS = [
  ['neck', 'Neck', 'How long the neck is drawn.'], ['legs', 'Legs', 'How long the legs are drawn.'], ['tail', 'Tail', 'How long the tail is drawn.'], ['head', 'Head', 'How big the head is drawn.'],
  ['hue', 'Skin colour', 'The colour of its skin, from red through yellow, green and blue to purple.'], ['light', 'Skin lightness', 'How dark or pale its skin is.'], ['pattern', 'Pattern', 'How strongly it is striped.'],
];
export const NT = TRAITS.length, NL = LOOKS.length, NG = NT + NL;
// (where each gene sits in an animal's row of numbers: G.size, G.armour, ... then G.neck, ...)
export const G = {};
TRAITS.forEach((t, i) => { G[t[0]] = i; });
LOOKS.forEach((t, i) => { G[t[0]] = NT + i; });
export const KINDS = ['Body', 'Senses', 'Mind', 'Health', 'Food', 'Life'];
export const geneName = (i) => (i < NT ? TRAITS[i][1] : LOOKS[i - NT][1]);
