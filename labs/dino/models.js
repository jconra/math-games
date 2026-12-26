// THE KINDS AND THE GAME'S MAKER'S MODELS: which of his rigged models (rigs/dino-1, his Tripo models rigged with the
// shared clips; the flyers' own rig with Fly, Glide, TakeOff, Land and Perch) draws each species of each kind of the
// Real-time Ecosystem Lab, grown and young. A kind may be drawn by several species (round eleven, the game's maker: "And
// putting some more species in the dino lab?"): the engine says which (species.js forms, slot 24 of an animal), each
// drawn as itself at its own real size. Round one's 16 files are his rigs unchanged; round eleven's are the Dino Models
// Lab's small web copies of the same rigs (meshopt-packed: the decoder beside this page). Clip lengths and speeds, and each
// model's own measures (box, hips, head, as the Models Lab measured them), are in models/clips.json.
import { SIZES, scaleFor } from '../dino-models/sizes.js?v=2';

// kind -> species (the engine's form names, labs/ecosystem-rt/species.js) -> { grown, baby }
// (a species with no baby model of its own uses its kind's: the baby models are hatchlings, much alike at that size)
export const MODELS = {
  runner: { Gallimimus: { grown: 'Gallimimus', baby: 'GallimimusBaby' } },
  horned: { Triceratops: { grown: 'Triceratops', baby: 'TriceratopsBaby' } },
  raptor: { Deinonychus: { grown: 'Deinonychus', baby: 'VelociraptorBaby' }, Coelophysis: { grown: 'Coelophysis', baby: 'VelociraptorBaby' } },
  tyrant: { Tyrannosaurus: { grown: 'Tyrannosaurus-Smart', baby: 'TrexBaby' }, Giganotosaurus: { grown: 'Giganotosaurus', baby: 'TrexBaby' } },
  duckbill: { Parasaurolophus: { grown: 'Parasaurolophus', baby: 'ParasaurolophusBaby' }, Corythosaurus: { grown: 'Corythosaurus', baby: 'ParasaurolophusBaby' },
    Edmontosaurus: { grown: 'Edmontosaurus', baby: 'ParasaurolophusBaby' }, Ouranosaurus: { grown: 'Ouranosaurus', baby: 'ParasaurolophusBaby' } },
  domehead: { Pachycephalosaurus: { grown: 'Pachycephalosaurus', baby: 'PachycephalosaurusBaby' } },
  clubtail: { Ankylosaurus: { grown: 'Ankylosaurus', baby: 'AnkylosaurusBaby' } },
  plateback: { Stegosaurus: { grown: 'Stegosaurus', baby: 'StegosaurusBaby' } },
  longneck: { Brachiosaurus: { grown: 'Brachiosaurus', baby: 'LongNeckBaby' }, Diplodocus: { grown: 'Diplodocus', baby: 'LongNeckBaby' } },
  scavenger: { Compsognathus: { grown: 'Compsognathus', baby: 'Compsognathus' } },
  eggthief: { Oviraptor: { grown: 'Oviraptor', baby: 'OviraptorBaby' } },
  fisher: { Spinosaurus: { grown: 'Spinosaurus', baby: 'SpinosaurusBaby' } },
  midhunter: { Allosaurus: { grown: 'Allosaurus', baby: 'TrexBaby' }, Albertosaurus: { grown: 'Albertosaurus', baby: 'TrexBaby' },
    Carnotaurus: { grown: 'Carnotaurus', baby: 'TrexBaby' }, Ceratosaurus: { grown: 'Ceratosaurus', baby: 'TrexBaby' } },
  flyer: { Pteranodon: { grown: 'Pteranodon2', baby: 'Pteranodon2' } },
  mammal: { Mammal: { grown: 'Mammal', baby: 'Mammal' } },
  // (round twelve, the sea: his four swimmers (rigs/dino-swim, the Models Lab's packed copies); no baby models, so a young one
  // is the grown model drawn small)
  mosasaur: { Mosasaurus: { grown: 'Mosasaurus', baby: 'Mosasaurus' } },
  plesio: { Plesiosaurus: { grown: 'Plesiosaur', baby: 'Plesiosaur' } },
  turtle: { Archelon: { grown: 'Archelon', baby: 'Archelon' } },
  shark: { Cretoxyrhina: { grown: 'Cretoxyrhina', baby: 'Cretoxyrhina' } },
};
// the models of round one, kept as his rigs were (the rest are the Models Lab's packed copies)
export const RIGS_AS_THEY_WERE = ['Ankylosaurus', 'AnkylosaurusBaby', 'Deinonychus', 'Gallimimus', 'GallimimusBaby', 'Pachycephalosaurus', 'PachycephalosaurusBaby', 'Parasaurolophus', 'ParasaurolophusBaby', 'Stegosaurus', 'StegosaurusBaby', 'TrexBaby', 'Triceratops', 'TriceratopsBaby', 'Tyrannosaurus-Smart', 'VelociraptorBaby'];
// the flying models: drawn in the air when they travel, on the ground when they stand (driver.js flyer mode)
export const FLYERS = new Set(['Pteranodon2']);
// the swimming models: drawn in the sea at their depth, with their own clips (driver.js stepSwim)
export const SWIMMERS = new Set(['Mosasaurus', 'Plesiosaur', 'Archelon', 'Cretoxyrhina']);
// the size the real-size table measures each flyer by
const HOW = { Pteranodon2: 'span' };

// a young animal under this share of its grown length is drawn with the baby model (a little over half grown by weight
// is about 0.82 of the length; the baby models are hatchlings, so they stand for the smallest)
export const BABY_UNDER = 0.58;
const formsOf = (kind) => MODELS[kind] || null;
// the species to draw: the engine's form name if this kind has a model for it, else the kind's first
export function formOf(kind, form) { const F = formsOf(kind); if (!F) return null; return F[form] ? form : Object.keys(F)[0]; }
export function modelFor(kind, lenShare, form) { const F = formsOf(kind); if (!F) return null; const m = F[formOf(kind, form)]; return lenShare < BABY_UNDER ? m.baby : m.grown; }
export const allModelNames = () => [...new Set(Object.values(MODELS).flatMap((F) => Object.values(F).flatMap((m) => [m.grown, m.baby])))];

// HOW BIG TO DRAW IT (round eleven: "the most accurate sizes"): the grown model by the real-size rule (sizes.js scaleFor: its
// hips and head as tall as the real animal's), times its share of its kind's grown length in the engine (a young one, or a
// big or small grown one); a baby model, at the size the grown model would be drawn at that share, by the middle way between
// matching its hips and matching its length (the hatchling models are big-headed and long-legged)
//   meas(name): the model's own measures { len, span, tall, hip, head } (clips.json m); share: its length / its kind's grown length
const memo = new Map();
export function grownScale(form, grown, meas) {
  const key = form + '|' + grown; let s = memo.get(key);
  if (s === undefined) { const r = SIZES[form], m = meas(grown); if (!r || !m) return 0; s = scaleFor(m, r, HOW[grown]); memo.set(key, s); }
  return s;
}
export function drawScale(kind, form, model, share, meas) {
  const f = formOf(kind, form); if (!f) return 0; const g = MODELS[kind][f].grown, s = grownScale(f, g, meas) * share;
  if (model === g) return s;
  const G = meas(g), B = meas(model); if (!G || !B) return s;
  const byLen = s * G.len / B.len, byHip = G.hip && B.hip ? s * G.hip / B.hip : byLen;
  return Math.sqrt(byLen * byHip);
}
// each kind's colour for dots, rings and the charts' legend (picked to tell apart on green ground)
export const KIND_COLOUR = { runner: '#e8d27a', horned: '#8fd06a', raptor: '#ff8a4a', tyrant: '#ff3b30', duckbill: '#6fc0ff', domehead: '#c79bff', clubtail: '#d9d9d9', plateback: '#ffb36b',
  longneck: '#ffffff', scavenger: '#bfa', eggthief: '#fc8', fisher: '#4ff', midhunter: '#f6a', flyer: '#aaf', mammal: '#a86',
  mosasaur: '#3b7dff', plesio: '#7fe0c8', turtle: '#b7e05a', shark: '#c0c8d8' };
