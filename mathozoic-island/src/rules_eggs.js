// NESTS, EGGS, THE INCUBATOR AND A BABY, IN THE GAME: every number of eggs.js and what goes with it (incubator.js, hatch.js, babies.js, logpage.js), plain data. What an egg of each kind is (its size, its days, how warm it
// likes it) is labs/dino/eggkinds.js; what the mother does, labs/ecosystem-rt/eggs.js. All of it is a STAND-IN till the game's maker says, but for what is marked as his.
export const EGG = {
  // the island keeps a nest of each kind from this day on ("not on the first day")
  from: 2,
  // metres: a nest so near is seen, and is on your map from then on; how near you stand for its sign
  seen: 22, reach: 1.1,
  // how far from the egg you stand to bend for it, and from the incubator's middle
  stand: 0.5, front: 0.82,
  // carrying it: this share of your walk, no running; seconds till it is as cold as the air; under this share of its warmth "Keep it warm"; the air (°F)
  walk: 0.62, cools: 240, cold: 0.4, air: 74,
  // seconds: bending to it, and up again
  down: 0.95, up: 1.1,
};
export const INCUBATOR = {
  // his model stands on a low stand of boards, so that you look down into it: how high (metres); the bowl the egg lies in, the middle one in front (metres in his model: x, the bowl's floor, z), and how high its rim is
  high: 0.3, bowl: [-0.04, 0.39, 0.14], rim: 0.46, lamps: [[-0.215, 0.79, -0.085], [0.235, 0.78, 0.0]],
  // an island day while you play, seconds (labs/ecosystem-rt TPD); how fast it warms the egg and how fast that cools without power (°F a second)
  day: 1800, warms: 1.6, cools: 0.08,
  // the warmer end and the cooler end of what an egg of a kind likes, °F either side: one gives a girl, the other a boy. So it is with crocodiles and turtles today, whose eggs have no sex until the warmth of the nest gives it; of
  // dinosaurs nobody knows
  either: 2,
  // how damp the air by the eggs is, percent: where the dial stands as an egg is laid in, how far a press moves it, its two ends. Wrong, it harms nothing: the egg takes longer, the further off the longer, down to
  // `slow` of its pace when it is `far` percent off or more
  damp: { start: 50, press: 5, least: 20, most: 90, slow: 0.5, far: 30 },
};
// HOW DAMP AN EGG OF EACH KIND LIKES IT, percent. STAND-INS, none of them known: river and forest country damper, hill and dry open country drier. What each was gone by: long-necks' shells are full of pores, as those of
// eggs buried in damp ground are today; duckbills built bowls of mud; the egg thieves' nests are found in what was a desert. None is where the dial stands at first: each has to be set
export const DAMP = { horned: 60, duckbill: 70, runner: 40, domehead: 35, clubtail: 40, plateback: 65, eggthief: 30, longneck: 75, raptor: 55, midhunter: 45, tyrant: 65, fisher: 80 };
export const BABY = {
  // a baby is a baby (it keeps at your heels, and its own small model is drawn) until it is this share of a grown one's length (labs/dino/models.js BABY_UNDER)
  under: 0.58,
  // from its hatching to its whole hatchling's size, seconds of play: it was small enough to be in the egg
  fills: 900,
  // it is hungry when it could eat this many berries more; how many go in the hand at once; metres its sign reaches
  hungry: 3, handful: 6, reach: 1.9,
  // it runs to you while something that eats meat is this near it, metres
  afraid: 24,
  // left farther behind than this, and out of your sight, it is by you when you look again
  far: 26,
  // seconds: how long it eats out of your hand, how long you stroke it
  eats: 3.4, strokes: 4.6,
  // the first steps: for so many seconds it is slow on its feet and sits down now and then
  feet: 26,
  dries: 40,                                            // seconds till its coat is dry, once it has shaken itself. STAND-IN
  // a baby drawn with another animal's model has a coat of its own colour over it, till it has grown into its own: his: "a mid-hunter like a carno it could use the Trex baby model and then grow up as your pet". Shares of red, green, blue
  coats: { midhunter: [0.95, 0.5, 0.43] },
  names: ['Peanut', 'Poppy', 'Button', 'Bean', 'Pip', 'Waffle', 'Sprout', 'Coco', 'Noodle', 'Dot', 'Pumpkin', 'Ziggy', 'Mango', 'Tiny', 'Pogo', 'Olive'],
};
// THE HATCHERY LOG: what a grown one weighs (pounds) and eats, and one thing that is true of it. Weights: Triceratops 6 to 9 tonnes (Benson and others 2014), Parasaurolophus 2.5, Gallimimus 0.44, Pachycephalosaurus 0.45, Ankylosaurus 5 to 8,
// Stegosaurus 5 (Brassey and others 2015), Oviraptor about 35 kg, Brachiosaurus 28 to 58 (Benson and others 2014; the island's own is lighter), Deinonychus 70 to 100 kg. Facts: Triceratops: up to 800 teeth in batteries (Erickson and others 2015);
// Parasaurolophus' hollow crest sounded low notes (Weishampel 1981); ostrich dinosaurs among the fastest, 40 mph or so by their legs (Russell 1972 and later); domes healed from knocks (Peterson and others 2013); an ankylosaur's club could break bone (Arbour 2009);
// the big hunters: Carnotaurus 1.35 to 2 tonnes, its horns (Bonaparte and others 1990; Bates and others 2009); Tyrannosaurus about 8, its bite broke bone (Erickson and others 1996; Gignac and Erickson 2017); Spinosaurus about 7.4, the spines of its back up to 1.65 m tall (Stromer 1915; Sereno and others 2022).
// Stegosaurus' brain was the size of a lime, plates carried blood (Farlow and others 1976, 2010); Oviraptor's name means egg thief, but the eggs were its own (Norell and others 1995); a sauropod grew from an egg no bigger than a football; Deinonychus had feathers as its cousins did
export const LOG = {
  horned: { weighs: 13000, eats: 'Low plants', fact: ['Its mouth held up to', '800 teeth.'] },
  duckbill: { weighs: 5500, eats: 'Leaves and twigs', fact: ['Its hollow crest worked', 'like a trombone.'] },
  runner: { weighs: 950, eats: 'Plants, small animals', fact: ['It ran as fast as', 'an ostrich.'] },
  domehead: { weighs: 1000, eats: 'Leaves and fruit', fact: ['The bone of its dome was', '9 inches thick.'] },
  clubtail: { weighs: 13000, eats: 'Low plants', fact: ['Its tail club could', 'break bones.'] },
  plateback: { weighs: 11000, eats: 'Low plants', fact: ['Its brain was the size', 'of a lime.'] },
  eggthief: { weighs: 75, eats: 'Plants and shellfish', fact: ['It is named egg thief, but', 'the eggs were its own.'] },
  longneck: { weighs: 70000, eats: 'Treetops', fact: ['It hatched no bigger than', 'a cat.'] },
  raptor: { weighs: 180, eats: 'Meat', fact: ['It had feathers, like', 'a bird.'] },
  midhunter: { weighs: 3500, eats: 'Meat', fact: ['It had a horn over', 'each eye.'] },
  tyrant: { weighs: 18000, eats: 'Meat', fact: ['Its bite could', 'break bones.'] },
  fisher: { weighs: 16000, eats: 'Fish', fact: ['The sail on its back was', 'as tall as a person.'] },
};
// HOW LONG A BABY OF EACH KIND IS as the island hatches it (metres; the lab's own growing: labs/ecosystem-rt), and how tall standing, a share of that (the models measured in their clips). It comes out as long as it can be curled up in its egg (eggkinds.js `born`), and grows from that to this
export const SIZES = {
  horned: { long: 0.79, tall: 0.42 }, duckbill: { long: 0.66, tall: 0.42 }, runner: { long: 0.62, tall: 0.5 }, domehead: { long: 0.47, tall: 0.45 }, clubtail: { long: 0.72, tall: 0.32 },
  plateback: { long: 0.59, tall: 0.45 }, eggthief: { long: 0.28, tall: 0.5 }, longneck: { long: 1.67, tall: 0.42 }, raptor: { long: 0.51, tall: 0.42 },
  midhunter: { long: 0.82, tall: 0.49 }, tyrant: { long: 1.41, tall: 0.47 }, fisher: { long: 0.99, tall: 0.43 },
};
