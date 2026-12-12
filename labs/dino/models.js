// THE KINDS AND THE GAME'S MAKER'S MODELS: which of his rigged models (rigs/dino-1, all with the same 22 clips) stands
// for each kind of the Real-time Ecosystem Lab, grown and young. The table is the options round's (SM/DINO_VIEW_OPTIONS.md);
// the files are copied into models/ (the rig's out/ folder, unchanged), with their clips' lengths and speeds in
// models/clips.json. A kind with no line here is drawn as a plain stand-in (a coloured shape at its size).
export const MODELS = {
  runner: { grown: 'Gallimimus', baby: 'GallimimusBaby' },
  horned: { grown: 'Triceratops', baby: 'TriceratopsBaby' },
  raptor: { grown: 'Deinonychus', baby: 'VelociraptorBaby' },
  tyrant: { grown: 'Tyrannosaurus-Smart', baby: 'TrexBaby' },
  duckbill: { grown: 'Parasaurolophus', baby: 'ParasaurolophusBaby' },
  domehead: { grown: 'Pachycephalosaurus', baby: 'PachycephalosaurusBaby' },
  clubtail: { grown: 'Ankylosaurus', baby: 'AnkylosaurusBaby' },
  plateback: { grown: 'Stegosaurus', baby: 'StegosaurusBaby' },
};
// (the kinds the lab keeps switched off have models of his too, not copied in this round: Long-neck Brachiosaurus and
// LongNeckBaby, Little scavenger Compsognathus, Egg thief Oviraptor and OviraptorBaby, Fisher Spinosaurus and
// SpinosaurusBaby, Mid hunter Allosaurus, Flyer Pteranodon, Small mammal Repenomamus: SM/rigs/dino-1/out/)
// a young animal under this share of its grown length is drawn with the baby model (a little over half grown by weight
// is about 0.82 of the length; the baby models are hatchlings, so they stand for the smallest)
export const BABY_UNDER = 0.58;
export const modelFor = (kind, lenShare) => { const m = MODELS[kind]; return m ? (lenShare < BABY_UNDER ? m.baby : m.grown) : null; };
// each kind's colour for dots, rings and the charts' legend (the lab's own colours: charts.js styleFor by line; these are
// for the kinds, picked to tell apart on green ground)
export const KIND_COLOUR = { runner: '#e8d27a', horned: '#8fd06a', raptor: '#ff8a4a', tyrant: '#ff3b30', duckbill: '#6fc0ff', domehead: '#c79bff', clubtail: '#d9d9d9', plateback: '#ffb36b',
  longneck: '#ffffff', scavenger: '#bfa', eggthief: '#fc8', fisher: '#4ff', midhunter: '#f6a', flyer: '#aaf', mammal: '#a86' };
