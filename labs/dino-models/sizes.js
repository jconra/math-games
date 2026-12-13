// THE REAL SIZES: one place for how big each animal really was, for every lab (and the game) to read. Pure data and one
// rule, no three.js. Figures in metres; mid estimates for a grown animal, not the record ones; full table, with sources
// and how each derived figure was got, in SM/DINO_SIZES.md (SM = the space-math notes folder).
//   len: nose to tail; hip: height of the hip joint standing; head: height of the head (middle of the skull) as it usually
//     stood (a four-legged one in its usual carriage, a long-neck as the mainstream current reconstructions show it);
//   top: the highest point standing, where a sail, plates, crest, frill or back stands above the head (else top = head);
//   span: wingtip to wingtip (flyers);
//   depth: a swimmer's body depth, back to belly at its deepest (not counting fins or flippers);
//   young: for a baby, which young one the size is of; est: the figures that are worked out (see the notes), not read off;
//   src: where the figures come from (en = English Wikipedia's page on the animal, and the paper it names).
export const SIZES = {
  // ---- meat eaters ----
  Tyrannosaurus: { len: 12.3, hip: 3.8, head: 4.0, est: 'head', src: 'en Tyrannosaurus: Sue 12.3-12.8 m long, 3.66-3.96 m at the hips (FMNH); head about level with the hips (skeletal reconstructions)' },
  Spinosaurus: { len: 14, hip: 2.3, head: 2.7, top: 4.0, est: 'hip head top', src: 'en Spinosaurus: 14 m (Sereno et al. 2022; Ibrahim et al. 2014 over 15); short hind legs; back spines up to 1.65 m make the sail top' },
  Giganotosaurus: { len: 12.5, hip: 3.7, head: 3.9, est: 'hip head', src: 'en Giganotosaurus: 12.5 m (Coria & Salgado 1995; 12-13.2); femur 1.43 m, 5 cm longer than Sue\'s, so hips about T. rex\'s' },
  Allosaurus: { len: 8.0, hip: 2.4, head: 2.6, est: 'hip head', src: 'en Allosaurus: A. fragilis averaged 7.5-8 m (some 9); hip from its skeletal proportions (about 0.3 of its length)' },
  Albertosaurus: { len: 8.5, hip: 2.6, head: 2.8, est: 'hip head', src: 'en Albertosaurus: typical adults 8-9 m; hip by T. rex\'s proportions (0.31 of length)' },
  Baryonyx: { len: 8.8, hip: 2.5, head: 2.4, est: 'head', src: 'en Baryonyx: 7.5-10 m long, 2.5 m hip height; long low head carried about hip height' },
  Carnotaurus: { len: 7.8, hip: 2.4, head: 2.5, est: 'hip head', src: 'en Carnotaurus: 7.5-8 m, 7.8 m (Grillo & Delcourt 2016); long legs (hip 0.3 of length)' },
  Dilophosaurus: { len: 7.0, hip: 1.6, head: 2.0, est: 'head', src: 'en Dilophosaurus: about 7 m; 1.50-1.75 m at the hips (holotype 6.03 m long, hip 1.36 m)' },
  Ceratosaurus: { len: 6.0, hip: 1.7, head: 1.9, est: 'hip head', src: 'en Ceratosaurus: holotype 5.3-5.7 m, others 6-7 m; hip by its proportions' },
  Utahraptor: { len: 5.5, hip: 1.45, head: 1.7, est: 'hip head', src: 'en Utahraptor: 6-7 m first, 4.9 m (Molina-Perez & Larramendi 2019), adult in the bonebed 4.8 m: mid 5.5; hip by Deinonychus\'s proportions' },
  Deinonychus: { len: 3.35, hip: 0.87, head: 1.0, est: 'head', src: 'en Deinonychus: 3.3-3.4 m long, hip 0.87 m (Paul)' },
  Coelophysis: { len: 3.0, hip: 1.0, head: 1.1, est: 'head', src: 'en Coelophysis: up to 3 m long, a little over 1 m at the hips' },
  Troodon: { len: 2.4, hip: 0.8, head: 1.0, est: 'hip head', src: 'en Stenonychosaurus (the Troodon of older books): up to 2.5 m; long legs (hip a third of its length)' },
  Velociraptor: { len: 1.8, hip: 0.5, head: 0.6, est: 'head', src: 'en Velociraptor: 1.5-2.07 m long, about 0.5 m high at the hips' },
  Oviraptor: { len: 1.8, hip: 0.6, head: 0.85, est: 'hip head', src: 'en Oviraptor: 1.6-2 m long; hip a third of its length, neck held up' },
  Compsognathus: { len: 1.25, hip: 0.29, head: 0.35, est: 'head', src: 'en Compsognathus: the grown French specimen 1.25-1.4 m long, 0.29 m at the hip (the German one is a young one, 0.7-0.9 m)' },
  // ---- plant eaters ----
  Edmontosaurus: { len: 10.5, hip: 2.9, head: 2.6, top: 3.2, est: 'hip head top', src: 'en Edmontosaurus: a grown one 9-12 m; standing on all fours, the back over the hips the highest point, head a little lower' },
  Therizinosaurus: { len: 9.5, hip: 3.0, head: 4.5, est: '', src: 'en Therizinosaurus: 9-10 m long, 4-5 m tall; hip height about 3 m (Senter & James 2010, hip heights of the giant theropods)' },
  Parasaurolophus: { len: 8.5, hip: 2.4, head: 2.4, top: 2.8, est: 'hip head top', src: 'en Parasaurolophus: average adult 7.5 m (Paul), type specimen 9.45 m: mid 8.5; the crest above the head' },
  Corythosaurus: { len: 8.5, hip: 2.3, head: 2.3, top: 2.6, est: 'hip head top', src: 'en Corythosaurus: 7.7-9 m (AMNH 5240 8.1 m); skull with crest 0.71 m tall' },
  Ouranosaurus: { len: 7.5, hip: 2.0, head: 1.8, top: 2.6, est: 'hip head top', src: 'en Ouranosaurus: 7-8.3 m; back spines up to 0.63 m over the hips' },
  Gallimimus: { len: 6.0, hip: 1.9, head: 2.4, est: 'head', src: 'en Gallimimus: adults about 6 m long, 1.9 m tall at the hip' },
  Pachycephalosaurus: { len: 4.5, hip: 1.3, head: 1.4, est: 'hip head', src: 'en Pachycephalosaurus: about 4.5 m; hip by its relatives\' proportions' },
  Psittacosaurus: { len: 1.8, hip: 0.5, head: 0.55, top: 0.6, est: 'hip head top', src: 'en Psittacosaurus: old adults nearly 2 m (P. mongoliensis): 1.8 for a grown one; tail bristles the top' },
  // ---- armoured and horned ----
  Triceratops: { len: 8.5, hip: 2.4, head: 1.8, top: 2.9, est: 'hip head', src: 'en Triceratops: 8-9 m; "Big John" 8 m long and 3 m tall, "Kelsey" about 7 m and 2.3 m tall: 2.9 for 8.5 m (the top of the frill and back)' },
  Stegosaurus: { len: 7.0, hip: 2.0, head: 0.9, top: 3.2, est: 'hip', src: 'en Stegosaurus: S. stenops 6.5 m, S. ungulatus 7 m; de Stegosaurus: a little over 3 m high, head no higher than 1 m (Carpenter 1998)' },
  Ankylosaurus: { len: 6.25, hip: 1.7, head: 1.0, top: 1.8, est: 'head top', src: 'en Ankylosaurus: CMN 8880 about 6.25 m long, 1.7 m at the hips (Carpenter 2004); range 6-8 m' },
  Styracosaurus: { len: 5.5, hip: 1.65, head: 1.3, top: 1.8, est: 'head', src: 'en Styracosaurus: 5-5.5 m long (S. albertensis 5.5-5.8), 1.65 m at the hips, stood about 1.8 m tall' },
  Kentrosaurus: { len: 4.5, hip: 1.3, head: 0.8, top: 1.9, est: 'hip head top', src: 'en Kentrosaurus: generally 4-4.5 m; could eat up to 1.7 m on all fours; spikes over the hips the top' },
  Protoceratops: { len: 2.0, hip: 0.6, head: 0.6, top: 0.75, est: 'hip head top', src: 'en Protoceratops: up to 2-2.5 m long, 62-104 kg' },
  // ---- long-necks ----
  Diplodocus: { len: 25, hip: 3.6, head: 4.5, est: 'hip head', src: 'en Diplodocus: D. carnegii 24-26 m (CM 84 26 m); neck held a little above level (Taylor et al. 2009)' },
  Brachiosaurus: { len: 21, hip: 5.0, head: 11, est: 'hip', src: 'en Brachiosaurus: 18-22 m long; height 9.4 m and 12-13 m by different authors, head over 9 m even with a less steep neck' },
  Amargasaurus: { len: 10, hip: 2.3, head: 2.4, top: 2.7, est: 'hip head top', src: 'en Amargasaurus: 9-13 m (10 m usual); fed up to 2.7 m; neck spines up to 0.6 m' },
  // ---- flyers and small animals ----
  Quetzalcoatlus: { head: 4.5, span: 10.5, est: 'head', src: 'en Quetzalcoatlus: wingspan 10-11 m; shoulder 2-3 m, head held more than 4 m up, like a giraffe' },
  Pteranodon: { span: 5.6, src: 'en Pteranodon: average adult male wingspan 5.6 m (females 3.8 m)' },
  Archaeopteryx: { span: 0.6, len: 0.45, est: 'span len', src: 'en Archaeopteryx: the largest up to 50 cm long and 70 cm across the wings; most specimens smaller' },
  Microraptor: { len: 0.77, span: 0.9, src: 'en Microraptor: M. gui holotype 77 cm long, 88-94 cm wingspan' },
  Meganeura: { len: 0.4, span: 0.7, est: 'len', src: 'en Meganeura: wings 32 cm each, 65-75 cm across; folded back, its length is a wing and the head and thorax' },
  Repenomamus: { len: 1.0, src: 'en Repenomamus: R. giganticus over 1 m long, 12-14 kg (Hu et al. 2005)' },
  Mammal: { len: 0.4, est: 'len', src: 'picked: no one species; most mammals of the time were mouse- to cat-sized' },
  // ---- swimmers (no published body depths: each depth is worked out from the animal's shape, see the notes) ----
  Mosasaurus: { len: 11, depth: 1.3, est: 'depth', src: 'en Mosasaurus: M. hoffmannii about 11 m (Fanti et al. 2014: over 11 m from a 1.45 m skull; Gayford et al. 2024: 12 m), older estimates up to 17 m now thought too long; depth about an eighth of its length (reconstructions)' },
  Plesiosaurus: { len: 3.2, depth: 0.4, est: 'depth', src: 'en Plesiosaurus: P. dolichodeirus 2.87-3.5 m (Sollas 1881; Storrs 1997); depth from its broad flat body' },
  Archelon: { len: 4.0, depth: 0.9, est: 'depth', src: 'en Archelon: the holotype 3.52 m long (Wieland 1896), the biggest ("Brigitta") 4.6 m, flippers 4 m across (Hoganson & Woodward 2004); shell height about a third of its length, as in sea turtles today' },
  Cretoxyrhina: { len: 6, depth: 1.2, est: 'depth', src: 'en Cretoxyrhina: about 5 m at 15 years and over 7 m at its oldest (Shimada 2008), up to 8 m (Newbrey et al. 2013); depth about a fifth of its length, as a great white' },
  // ---- babies: the youngest one found where one is published, else picked ----
  LongNeckBaby: { len: 2.0, young: 'a young juvenile, "Toni"', src: 'en Brachiosaurus: Toni (SMA 0009), a young juvenile about 2 m long (Carballido et al. 2012)' },
  SpinosaurusBaby: { len: 1.78, young: 'the smallest one found', src: 'en Spinosaurus: the smallest specimen, about 1.78 m (Maganuco & Dal Sasso 2018)' },
  TrexBaby: { len: 0.75, young: 'a hatchling', src: 'en Tyrannosaurus: hatchling RSKM P2416.82 about 75 cm and 2.5 kg' },
  ParasaurolophusBaby: { len: 2.5, young: 'under a year old, "Joe"', src: 'en Parasaurolophus: the youngest found, under a year old, 2.5 m (Farke et al. 2013)' },
  TriceratopsBaby: { len: 0.9, est: 'len', young: 'picked', src: 'picked: the youngest Triceratops skull is 38 cm long (en Triceratops), but no body length is published' },
  StegosaurusBaby: { len: 1.5, young: 'the smaller of two juveniles', src: 'en Stegosaurus: two juveniles, 1.5 m and 2.6 m long' },
  AnkylosaurusBaby: { len: 0.8, est: 'len', young: 'picked', src: 'picked: no young Ankylosaurus is known' },
  TherizinosaursBaby: { len: 0.8, est: 'len', young: 'picked', src: 'picked: therizinosaur embryos are known, but no young Therizinosaurus' },
  GallimimusBaby: { len: 2.15, hip: 0.79, young: 'a juvenile', src: 'en Gallimimus: juvenile ZPAL MgD-I/94 about 2.15 m long, 0.79 m at the hip' },
  PachycephalosaurusBaby: { len: 0.6, est: 'len', young: 'picked', src: 'picked: no small young Pachycephalosaurus is published' },
  VelociraptorBaby: { len: 0.4, est: 'len', young: 'picked', src: 'picked: no young Velociraptor is known' },
  OviraptorBaby: { len: 0.35, est: 'len', young: 'picked', src: 'picked: oviraptorid eggs are 14-18 cm; no hatchling length is published' },
};

// THE SIZING RULE. The models are chunkier than the animals were (short tails, big heads held high), so no one scale makes
// their length and their heights all right. The eye judges an animal beside a person mostly by its height, so a model is
// grown by its heights: the middle way (geometric mean) between the scale that makes its hips right and the scale that
// makes its head right; its length is then what the model's shape gives (often short: the models' tails are). Of the ways
// tried (SM/DINO_SIZES.md) this kept hips and head closest across the set, and it never shrinks a body to stretch a tail.
//   Where the model holds its head far from where the animal usually did (more than 1.8 times higher or lower against its
// hips: the Diplodocus and Amargasaurus models rear their necks up), its head says nothing about its size: the middle way
// between its hips and its length instead. With one real height only, the middle way between that and the length (or that
// height alone with no length, the walking Quetzalcoatlus); with none (most babies, the small animals), the length.
//   m: the model's own measures in its units (the lab's models.json): len (nose to tail, z), span (x), tall (its top),
//     hip (the hip joint), head (the middle of its head), both standing as the lab shows it;
//   r: the real figures (SIZES[kind]); how: 'span' to fit the wingspan (a flying model), else by the rule
//   A swimmer has no hips or head height to stand by: the middle way between the scale that makes its length right and the
// one that makes its body depth right (m.depth: the model's body depth, fins and flippers left out, from swim.py).
export const POSE_LIMIT = 1.8;
export function scaleFor(m, r, how) {
  if (how === 'span') return r.span / m.span;
  if (r.depth && m.depth && r.len && m.len) return Math.sqrt((r.len / m.len) * (r.depth / m.depth));
  const sHip = r.hip && m.hip ? r.hip / m.hip : 0, sHead = r.head && m.head ? r.head / m.head : 0, sLen = r.len && m.len ? r.len / m.len : 0;
  if (sHip && sHead) {
    const q = (m.head / m.hip) / (r.head / r.hip);
    if (q > POSE_LIMIT || q < 1 / POSE_LIMIT) return sLen ? Math.sqrt(sHip * sLen) : sHip;
    return Math.sqrt(sHip * sHead);
  }
  const one = sHip || sHead;
  if (one) return sLen ? Math.sqrt(one * sLen) : one;
  if (sLen) return sLen;
  return r.tall && m.tall ? r.tall / m.tall : 1;
}
