// THE KINDS: every dinosaur and prehistoric animal the game's maker has a rigged model of (SM/rigs/dino-1/out/, his
// Tripo models rigged by script with the shared clips; the flyers' newer rigs from SM/rigs/dino-1/work/fly/out/). Pets and
// today's animals (cats, dogs, bison, moose, bear, fox, goat, rabbit, frog, lizard) are left out on purpose.
// Pure data, no three.js: the page, the tests and the build script (SM/rigs/dino-models/tools/build.mjs) all read it.
//   file: the model shown first (the one the Dino Lab uses where it has one, else the newest rig);
//   versions: the other models of the same animal, [file, plain label]; the page offers them as a "Version" switch;
//   size: [metres, how measured]: 'len' nose to tail, 'span' wingtip to wingtip, 'tall' standing height (to the head). The
//     figure the gallery shows and the line-up sorts by; it is sizes.js's (the real sizes, each with its source there: length,
//     hip and head height; the tests keep the two the same). How big the model is drawn is sizes.js's scaleFor, from those
//     real heights; the babies' are the youngest one found where one is published, else picked, see `baby`;
//   fly: the model lives in the flyers' folder (work/fly/out) rather than out/
//   swim: a swimmer: the model lives in the swimmers' folder (SM/rigs/dino-swim/out, rigged by SM/rigs/dino-1/swim.py, with
//     the swimmers' own clips) and is shown in water
export const GROUPS = [
  ['meat', 'Meat eaters', 'Hunters and scavengers, biggest first.'],
  ['plant', 'Plant eaters', 'Duck-bills, dome-heads, the ostrich-like runner and the long-clawed Therizinosaurus.'],
  ['armour', 'Armoured and horned', 'Plates, spikes, clubs, horns and frills.'],
  ['longneck', 'Long-necks', 'The sauropods.'],
  ['small', 'Flyers and small animals', 'Pterosaurs, the giant dragonfly, the feathered gliders and the mammals of the time.'],
  ['swim', 'Swimmers', 'The sea reptiles and the shark of the Cretaceous seas, shown in water: the mosasaur, the plesiosaur, the giant sea turtle and the ginsu shark.'],
  ['baby', 'Babies', 'The young ones: each the size of the youngest one found where one is published (a hatchling T. rex, a year-old Parasaurolophus), else picked.'],
];

export const KINDS = [
  // ---- meat eaters ----
  { id: 'Tyrannosaurus', name: 'Tyrannosaurus rex', group: 'meat', file: 'Tyrannosaurus-Smart', size: [12.3, 'len'],
    versions: [['Tyrannosaurus-HD3.5', 'Lighter model (Tripo HD 3.5: half the triangles)']], about: 'The tyrant king: the biggest-jawed hunter of the last days of the dinosaurs.' },
  { id: 'Spinosaurus', name: 'Spinosaurus', group: 'meat', file: 'Spinosaurus', size: [14, 'len'],
    versions: [['Spinosaurus_tripoA', 'First model (11 clips)']], about: 'A long-snouted fish eater with a sail on its back.' },
  { id: 'Giganotosaurus', name: 'Giganotosaurus', group: 'meat', file: 'Giganotosaurus', size: [12.5, 'len'], about: 'A giant hunter from South America, as long as T. rex.' },
  { id: 'Allosaurus', name: 'Allosaurus', group: 'meat', file: 'Allosaurus', size: [8, 'len'],
    versions: [['Allosaurus_tripoA', 'First model (11 clips)']], about: 'The big hunter of the Jurassic, in the time of Stegosaurus.' },
  { id: 'Albertosaurus', name: 'Albertosaurus', group: 'meat', file: 'Albertosaurus', size: [8.5, 'len'], about: 'A lighter cousin of T. rex that may have hunted in groups.' },
  { id: 'Baryonyx', name: 'Baryonyx', group: 'meat', file: 'Baryonyx', size: [8.8, 'len'], about: 'A fish eater with a great hooked thumb claw.' },
  { id: 'Carnotaurus', name: 'Carnotaurus', group: 'meat', file: 'Carnotaurus', size: [7.8, 'len'], about: 'The bull-horned hunter with tiny arms.' },
  { id: 'Dilophosaurus', name: 'Dilophosaurus', group: 'meat', file: 'Dilophosaurus', size: [7, 'len'],
    versions: [['Dilophosaurus_nojaw', 'Without a moving jaw (11 clips)'], ['Dilophosaurus_scriptjaw', 'First jaw found by the script (11 clips)']], about: 'An early hunter with two thin crests on its head.' },
  { id: 'Ceratosaurus', name: 'Ceratosaurus', group: 'meat', file: 'Ceratosaurus', size: [6, 'len'], about: 'A hunter with a horn on its nose.' },
  { id: 'Utahraptor', name: 'Utahraptor', group: 'meat', file: 'Utahraptor', size: [5.5, 'len'], about: 'The biggest raptor, with a huge sickle claw on each foot.' },
  { id: 'Deinonychus', name: 'Deinonychus', group: 'meat', file: 'Deinonychus', size: [3.35, 'len'], about: 'A pack-hunting raptor: the Dino Lab\'s raptor.' },
  { id: 'Coelophysis', name: 'Coelophysis', group: 'meat', file: 'Coelophysis', size: [3, 'len'], about: 'A slim, quick early hunter.' },
  { id: 'Troodon', name: 'Troodon', group: 'meat', file: 'Troodon', size: [2.4, 'len'], about: 'A big-eyed, big-brained small hunter.' },
  { id: 'Velociraptor', name: 'Velociraptor', group: 'meat', file: 'Velociraptor', size: [1.8, 'len'],
    versions: [['Velociraptor_tripoA', 'First model (11 clips)']], about: 'The real raptor was about the size of a turkey, with feathers.' },
  { id: 'Oviraptor', name: 'Oviraptor', group: 'meat', file: 'Oviraptor', size: [1.8, 'len'],
    versions: [['Oviraptor_armsup', 'First model, arms raised in Blender (11 clips)'], ['Oviraptor_v1', 'First model (11 clips)']], about: 'The "egg thief", with a toothless beak and feathered arms.' },
  { id: 'Compsognathus', name: 'Compsognathus', group: 'meat', file: 'Compsognathus', size: [1.25, 'len'], about: 'A chicken-sized little hunter.' },
  // ---- plant eaters ----
  { id: 'Edmontosaurus', name: 'Edmontosaurus', group: 'plant', file: 'Edmontosaurus', size: [10.5, 'len'], about: 'A big flat-headed duck-bill.' },
  { id: 'Therizinosaurus', name: 'Therizinosaurus', group: 'plant', file: 'Therizinosaurus', size: [9.5, 'len'],
    versions: [['Therizinosaurus_auto', 'The script\'s own rig, before the game\'s maker\'s (11 clips)']], about: 'A pot-bellied plant eater with claws as long as swords.' },
  { id: 'Parasaurolophus', name: 'Parasaurolophus', group: 'plant', file: 'Parasaurolophus', size: [8.5, 'len'],
    versions: [['Parasaurolophus_v1', 'First model (2 clips)']], about: 'The duck-bill with a long hollow crest it could call through.' },
  { id: 'Corythosaurus', name: 'Corythosaurus', group: 'plant', file: 'Corythosaurus', size: [8.5, 'len'], about: 'A duck-bill with a crest like a helmet.' },
  { id: 'Ouranosaurus', name: 'Ouranosaurus', group: 'plant', file: 'Ouranosaurus', size: [7.5, 'len'], about: 'A plant eater with a sail or hump along its back.' },
  { id: 'Gallimimus', name: 'Gallimimus', group: 'plant', file: 'Gallimimus', size: [6, 'len'],
    versions: [['Gallimimus_v1', 'First model (2 clips)']], about: 'The ostrich-like runner: the Dino Lab\'s runner.' },
  { id: 'Pachycephalosaurus', name: 'Pachycephalosaurus', group: 'plant', file: 'Pachycephalosaurus', size: [4.5, 'len'], about: 'The dome-head, with a skull a hand thick on top.' },
  { id: 'Psittacosaurus', name: 'Psittacosaurus', group: 'plant', file: 'Psittacosaurus', size: [1.8, 'len'], about: 'The parrot-beaked little cousin of the horned dinosaurs.' },
  // ---- armoured and horned ----
  { id: 'Triceratops', name: 'Triceratops', group: 'armour', file: 'Triceratops', size: [8.5, 'len'],
    versions: [['Triceratops-HD3.5', 'Lighter model (Tripo HD 3.5: half the triangles)']], about: 'Three horns and a great frill: the Dino Lab\'s three-horn.' },
  { id: 'Stegosaurus', name: 'Stegosaurus', group: 'armour', file: 'Stegosaurus', size: [7, 'len'], about: 'Plates along its back and spikes on its tail.' },
  { id: 'Ankylosaurus', name: 'Ankylosaurus', group: 'armour', file: 'Ankylosaurus', size: [6.25, 'len'], about: 'An armoured tank with a bony club on its tail.' },
  { id: 'Styracosaurus', name: 'Styracosaurus', group: 'armour', file: 'Styracosaurus', size: [5.5, 'len'], about: 'A horned dinosaur with long spikes round its frill.' },
  { id: 'Kentrosaurus', name: 'Kentrosaurus', group: 'armour', file: 'Kentrosaurus', size: [4.5, 'len'], about: 'A smaller, spikier cousin of Stegosaurus.' },
  { id: 'Protoceratops', name: 'Protoceratops', group: 'armour', file: 'Protoceratops', size: [2, 'len'], about: 'A sheep-sized early horned dinosaur with a frill and no horns.' },
  // ---- long-necks ----
  { id: 'Diplodocus', name: 'Diplodocus', group: 'longneck', file: 'Diplodocus', size: [25, 'len'], about: 'One of the longest animals ever, most of it neck and whip tail.' },
  { id: 'Brachiosaurus', name: 'Brachiosaurus', group: 'longneck', file: 'Brachiosaurus', size: [21, 'len'], about: 'The giraffe-like giant with long front legs.' },
  { id: 'Amargasaurus', name: 'Amargasaurus', group: 'longneck', file: 'Amargasaurus', size: [10, 'len'], about: 'A small long-neck with two rows of spines down its neck.' },
  // ---- flyers and small animals ----
  { id: 'Quetzalcoatlus', name: 'Quetzalcoatlus', group: 'small', file: 'Quetzalcoatlus', size: [4.5, 'tall'],
    versions: [['Quetzalcoatlus-Flying', 'Flying model (flies, glides, takes off, lands)', { fly: true, size: [10.5, 'span'] }]], about: 'A pterosaur with its head as high as a giraffe\'s standing, and wings 10.5 m across. This model walks on its folded wings; the flying one is its other version.' },
  { id: 'Pteranodon', name: 'Pteranodon', group: 'small', file: 'Pteranodon2', fly: true, size: [5.6, 'span'],
    versions: [['Pteranodon', 'Older flying rig (4 clips)'], ['Pteranodon_v1', 'First model (4 clips)']], about: 'A crested pterosaur that soared over the sea catching fish.' },
  { id: 'Archaeopteryx', name: 'Archaeopteryx', group: 'small', file: 'ArchaeopteryxFlying', fly: true, size: [0.6, 'span'],
    versions: [['ArchaeopteryxStanding', 'Standing model (perches and walks)', { fly: true, size: [0.45, 'len'] }]], about: 'The first bird, half dinosaur: teeth, claws on its wings and a long bony tail.' },
  { id: 'Microraptor', name: 'Microraptor', group: 'small', file: 'Microraptor', size: [0.77, 'len'], about: 'A crow-sized raptor with feathered wings on its arms and legs.' },
  { id: 'Meganeura', name: 'Meganeura', group: 'small', file: 'Meganeura_fly', size: [0.4, 'len'], about: 'A giant dragonfly from long before the dinosaurs, its wings 70 cm across (this model holds them folded back, so it is measured by its length, about 40 cm: a wing and its head and thorax).' },
  { id: 'Repenomamus', name: 'Repenomamus', group: 'small', file: 'Repenomamus', size: [1, 'len'], about: 'A badger-like mammal big enough to eat baby dinosaurs.' },
  { id: 'Mammal', name: 'Little mammal', group: 'small', file: 'Mammal', size: [0.4, 'len'], about: 'A small furry mammal of the dinosaurs\' time.' },
  // ---- swimmers (their own clips: SWIM_CLIPS) ----
  { id: 'Mosasaurus', name: 'Mosasaurus', group: 'swim', file: 'Mosasaurus', swim: true, size: [11, 'len'], about: 'A giant sea lizard, a cousin of today\'s monitor lizards, with paddles for legs and a shark-like tail fluke.' },
  { id: 'Plesiosaurus', name: 'Plesiosaurus', group: 'swim', file: 'Plesiosaur', swim: true, size: [3.2, 'len'], about: 'A long-necked sea reptile that "flew" through the water on four big flippers.' },
  { id: 'Archelon', name: 'Archelon', group: 'swim', file: 'Archelon', swim: true, size: [4, 'len'], about: 'The biggest sea turtle ever found, as long as a car, its front flippers beating like wings.' },
  { id: 'Cretoxyrhina', name: 'Cretoxyrhina', group: 'swim', file: 'Cretoxyrhina', swim: true, size: [6, 'len'], about: 'The "ginsu shark", a fast hunter as big as a great white.' },
  // ---- babies (the youngest one found where one is published, else picked: sizes.js says which) ----
  { id: 'LongNeckBaby', name: 'Baby long-neck', group: 'baby', file: 'LongNeckBaby', size: [2, 'len'], baby: 'Brachiosaurus', about: 'A young long-neck.' },
  { id: 'SpinosaurusBaby', name: 'Baby Spinosaurus', group: 'baby', file: 'SpinosaurusBaby', size: [1.78, 'len'], baby: 'Spinosaurus', about: 'A young Spinosaurus.' },
  { id: 'TrexBaby', name: 'Baby T. rex', group: 'baby', file: 'TrexBaby', size: [0.75, 'len'], baby: 'Tyrannosaurus', about: 'A young tyrant: the Dino Lab\'s.' },
  { id: 'ParasaurolophusBaby', name: 'Baby Parasaurolophus', group: 'baby', file: 'ParasaurolophusBaby', size: [2.5, 'len'], baby: 'Parasaurolophus', about: 'A young duck-bill: the Dino Lab\'s.' },
  { id: 'TriceratopsBaby', name: 'Baby Triceratops', group: 'baby', file: 'TriceratopsBaby', size: [0.9, 'len'], baby: 'Triceratops', about: 'A young three-horn: the Dino Lab\'s.' },
  { id: 'StegosaurusBaby', name: 'Baby Stegosaurus', group: 'baby', file: 'StegosaurusBaby', size: [1.5, 'len'], baby: 'Stegosaurus', about: 'A young plate-back: the Dino Lab\'s.' },
  { id: 'AnkylosaurusBaby', name: 'Baby Ankylosaurus', group: 'baby', file: 'AnkylosaurusBaby', size: [0.8, 'len'], baby: 'Ankylosaurus', about: 'A young club-tail: the Dino Lab\'s.' },
  { id: 'TherizinosaursBaby', name: 'Baby Therizinosaurus', group: 'baby', file: 'TherizinosaursBaby', size: [0.8, 'len'], baby: 'Therizinosaurus', about: 'A young Therizinosaurus.' },
  { id: 'GallimimusBaby', name: 'Baby Gallimimus', group: 'baby', file: 'GallimimusBaby', size: [2.15, 'len'], baby: 'Gallimimus', about: 'A young runner: the Dino Lab\'s.' },
  { id: 'PachycephalosaurusBaby', name: 'Baby Pachycephalosaurus', group: 'baby', file: 'PachycephalosaurusBaby', size: [0.6, 'len'], baby: 'Pachycephalosaurus', about: 'A young dome-head: the Dino Lab\'s.' },
  { id: 'VelociraptorBaby', name: 'Baby raptor', group: 'baby', file: 'VelociraptorBaby', size: [0.4, 'len'], baby: 'Velociraptor', about: 'A young raptor: the Dino Lab\'s baby raptor.' },
  { id: 'OviraptorBaby', name: 'Baby Oviraptor', group: 'baby', file: 'OviraptorBaby', size: [0.35, 'len'], baby: 'Oviraptor', about: 'A young Oviraptor.' },
];

// every model file the page can show: [file, kind, label, opts]; the first of a kind is its default
export function allModels() {
  const out = [];
  for (const k of KINDS) {
    out.push({ file: k.file, kind: k.id, label: 'Newest (shown first)', fly: !!k.fly, swim: !!k.swim, size: k.size, main: true });
    for (const [file, label, o = {}] of k.versions || []) out.push({ file, kind: k.id, label, fly: !!o.fly, size: o.size || k.size, main: false });
  }
  return out;
}

// the clips' plain names (the shared 22, then the flyers' own); a clip not listed shows by its own name
export const CLIP_NAMES = {
  Idle: ['Stand', 'Standing about, breathing'], Walk: ['Walk', 'Walking (in place: the ground would slide back at the clip\'s speed)'], Run: ['Run', 'Running (in place)'],
  Eat: ['Eat', 'Plant eaters crop at the ground; meat eaters bite down and pull'], Drink: ['Drink', 'Head down to the water, lapping'],
  Attack: ['Attack', 'Its own way of fighting: a bite, horns, a tail club, a head-butt, claws'], Roar: ['Roar', 'Head up, mouth wide (a closed-mouth boom where it has no moving jaw)'],
  Hurt: ['Hurt', 'A flinch'], LieDown: ['Lie down', 'From standing to lying (played backwards it stands up)'], Sleep: ['Sleep', 'Lying, breathing slowly'],
  Death: ['Die', 'Legs buckle, it rolls onto its side'], Sniff: ['Sniff', 'Nose along the ground, slow steps'], LookAround: ['Look around', 'Quick head turns, holding still between'],
  RubLeft: ['Rub left side', 'Leaning its left flank on something and rubbing'], RubRight: ['Rub right side', 'Leaning its right flank on something and rubbing'],
  Curl: ['Curl up', 'Lying curled, head round to its tail'], Threat: ['Threat', 'Side-on, bellowing and stamping'], Startle: ['Startle', 'Jerks back, freezes, steps back in'],
  Limp: ['Limp', 'Favouring its right hind leg'], Stalk: ['Stalk', 'Crouched, slow, head low and steady (meat eaters only)'], Shake: ['Shake', 'A shake from the head down to the tail'],
  Scratch: ['Scratch', 'A hind foot up to scratch (two legs), or rubbing its head on the ground (four legs)'],
  Fly: ['Fly', 'Flapping flight'], Glide: ['Glide', 'Wings held out, banking'], TakeOff: ['Take off', 'A crouch and a spring into the air'], Land: ['Land', 'Braking beats and touch down'],
  Perch: ['Perch', 'Wings folded, quick head glances'], Hop: ['Hop', 'Hopping'], Cruise: ['Cruise', 'A few beats, then a long glide'], Strike: ['Strike', 'A quick strike'],
  // (the swimmers': Glide and Idle are named for them in SWIM_NAMES, as the same names mean other things on land and in the air)
  Swim: ['Swim', 'Swimming at its cruising pace (in place: the sea floor would slide back at the clip\'s speed)'], SwimFast: ['Swim fast', 'Swimming flat out'],
  TurnLeft: ['Turn left', 'Swimming round to its left'], TurnRight: ['Turn right', 'Swimming round to its right'], Bite: ['Bite', 'A lunge with the jaws open, then a snap shut'],
  Hit: ['Hit', 'A flinch, as if struck'], Die: ['Die', 'Goes limp, rolls belly up and sinks slowly'], Surface: ['Surface', 'Up to the top for a breath, then back down'], Dive: ['Dive', 'From the top, tips its head down and dives'],
  // (round thirteen, the giant turtle on the sand: up the beach to nest, and digging it)
  Crawl: ['Crawl', 'On the sand: both front flippers reach and pull, the shell heaves forward, the back flippers shove'], Dig: ['Dig', 'On the sand: the back flippers dig by turns, scooping sand out from under the tail'],
};
// the swimmers' clips, in the order the page lists them, with their own plain names where a name means other things on land
export const SWIM_CLIPS = ['Swim', 'SwimFast', 'Glide', 'TurnLeft', 'TurnRight', 'Idle', 'Bite', 'Hit', 'Die', 'Surface', 'Dive'];
export const SWIM_NAMES = { Idle: ['Hover', 'Holding its place in the water, sculling gently (the shark cannot stop: it swims slowly)'], Glide: ['Glide', 'Coasting with its fins or flippers held still'] };
export const SHARED_CLIPS = ['Idle', 'Walk', 'Run', 'Eat', 'Drink', 'Attack', 'Roar', 'Hurt', 'LieDown', 'Sleep', 'Death', 'Sniff', 'LookAround', 'RubLeft', 'RubRight', 'Curl', 'Threat', 'Startle', 'Limp', 'Stalk', 'Shake', 'Scratch'];
