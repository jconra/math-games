// THE REAL SIZES IN THE ENGINE (round eleven). The game's maker: "We should try to use the most accurate sizes for the dino
// lab and the game also." Each kind's grown length is the real animal's, read from the one table of real sizes
// (labs/dino-models/sizes.js, SIZES: lengths and heights, each with its source; SM/DINO_SIZES.md), imported, never copied.
// The weights are not in that table, so they are here, each with its source, for the length that table picked: weight
// follows size, and food, speed, reach and the rest follow the weight by the engine's own rules (costs.js).
// Pure data and two small rules, no three.js and no other part of the lab, so the engine, the lab's page and the Dino Lab
// all read the same numbers.
import { SIZES } from '../dino-models/sizes.js?v=1';

// lengths the size table does not have (a flyer is measured there by its wingspan): worked out, and said so
export const MORE_LEN = {
  Pteranodon: { len: 2.3, src: 'worked out: the length his Pteranodon model has when grown to the table\'s 5.6 m wingspan (SM/DINO_SIZES.md, section 3)' },
};
// the grown length of an animal in the size table, in metres
export const realLen = (name) => (SIZES[name] && SIZES[name].len) || (MORE_LEN[name] && MORE_LEN[name].len) || 0;

// each kind's weight grown (kg), for the size of the animal the size table picked, with where it comes from ("en X" is English
// Wikipedia's page on X, read 2026-12-13). "kept": the weight the lab already had, which agrees with the page (SM/DINO_SIZES.md).
export const WEIGHTS = {
  Gallimimus: { kg: 414, src: 'kept: en Gallimimus, about 440 kg for a 6 m adult (the lab\'s 414 kg is 6% under)' },
  Triceratops: { kg: 8000, src: 'kept: en Triceratops, 6-12 t' },
  Deinonychus: { kg: 73, src: 'kept: en Deinonychus, 73 kg (Paul)' },
  Tyrannosaurus: { kg: 7210, src: 'kept: en Tyrannosaurus, "most modern estimates ranging between 5.4 and 8.0 t" (Sue alone 8.4-9.2 t)' },
  Brachiosaurus: { kg: 31800, src: 'kept: en Brachiosaurus, the holotype 28.3-46.9 t by different authors' },
  Ankylosaurus: { kg: 4800, src: 'en Ankylosaurus: AMNH 5214, 6.0-8.0 m long, 4.78 t (Benson et al. 2014; Arbour & Mallon 2017); the genus 4.8-8 t. The lab had 6 t, which with its old length rule drew it 8.3 m long' },
  Stegosaurus: { kg: 4000, src: 'kept: en Stegosaurus, S. stenops 3.5 t at 6.5 m, S. ungulatus larger' },
  Parasaurolophus: { kg: 3800, src: 'worked out from en Parasaurolophus: 2.6 t at 7.5 m (Paul), grown by the cube of the length to the table\'s 8.5 m (the page: a 9 m one over 5 t). The lab had 3 t' },
  Pachycephalosaurus: { kg: 388, src: 'kept: en Pachycephalosaurus, about 370-450 kg' },
  Compsognathus: { kg: 3, src: 'kept: en Compsognathus, about 3 kg grown' },
  Oviraptor: { kg: 36, src: 'en Oviraptor: 1.6-2 m long, 33-40 kg. The lab had 30 kg' },
  Spinosaurus: { kg: 7400, src: 'en Spinosaurus: 14 m and 7.4 t (Sereno et al. 2022). The lab had 6.1 t' },
  Allosaurus: { kg: 1800, src: 'kept: en Allosaurus, 1.7-2.3 t' },
  // (round sixteen, EVERY SPECIES ITS OWN NUMBERS: the other species of the five mixed kinds, each for the length the size table
  // picked, read 2026-12-16. Where the table's length differs from the one a weight was published for, the weight is grown by the
  // cube of the length, as for Parasaurolophus above; `lo`, `hi` the published range)
  Coelophysis: { kg: 20, lo: 15, hi: 25, src: 'en Coelophysis: Paul (1988) 15 kg for the slender form and 20 kg for the robust, later 25 kg; up to 3 m long' },
  Giganotosaurus: { kg: 6800, lo: 4200, hi: 13800, src: 'en Giganotosaurus: Hartman (2013) 6.8 t for the holotype; Seebacher (2001) 6.6 t; Reolid et al. (2021) 5.5-8.5 t, average 6.75 t; Coria & Currie (2002) 4.2 t up to Therrien & Henderson (2007) 13.8 t' },
  Diplodocus: { kg: 13000, lo: 12000, hi: 14800, src: 'en Diplodocus: "modern mass estimates for D. carnegii have tended to be in the 12-14.8 t range" (Paul 2016; Larramendi 2020)' },
  Corythosaurus: { kg: 3600, lo: 2500, hi: 3820, src: 'worked out from en Corythosaurus: Seebacher (2001) 3.1 t for AMNH 5240 (8.1 m), grown by the cube of the length to the table\'s 8.5 m; Colbert (1962) 3.82 t; Paul (2016) 2.5 t for a 7.7 m C. intermedius' },
  Edmontosaurus: { kg: 5600, lo: 4000, hi: 6000, src: 'en Edmontosaurus: Wosik & Evans (2022) 5.6 t, the average grown E. annectens, the largest over 6 t; Horner et al. (2004) about 4 t; exceptional giants about 15.9 t' },
  Ouranosaurus: { kg: 2200, lo: 2200, hi: 2200, src: 'en Ouranosaurus: 7-8.3 m long and 2.2 t (Taquet 1976; Paul 2010); the only published weight' },
  Albertosaurus: { kg: 2000, lo: 1300, hi: 3000, src: 'en Albertosaurus: grown ones 1.7-3.0 t (Christiansen & Farina 2004; Campione et al. 2014; Paul 2016), 1.3 t in the growth study (Erickson et al. 2006): 2 t for the table\'s 8.5 m' },
  Carnotaurus: { kg: 1500, lo: 1300, hi: 2100, src: 'en Carnotaurus: Mazzetta et al. (1998) 1.5 t; Bonaparte (1990) 1.35 t; Cerroni & Paulina-Carabajal (2019) 1.3-1.7 t; Paul (2010) 2 t; Mazzetta et al. (2004) 2.1 t' },
  Ceratosaurus: { kg: 680, lo: 420, hi: 1240, src: 'worked out from en Ceratosaurus: the holotype (5.3-5.7 m) 418, 524 or 670 kg; 524 kg at 5.5 m grown by the cube of the length to the table\'s 6 m; bigger ones (about 7 m) 450-1,240 kg' },
  Pteranodon: { kg: 30, src: 'kept: the lab\'s 30 kg (published estimates for a 5-6 m span run about 20-50 kg)' },
  Mammal: { kg: 0.3, src: 'kept: the lab\'s small night mammal, mouse- to rat-sized' },
  // (round twelve, the sea's four kinds, for the lengths the size table picked: Mosasaurus 11 m, Plesiosaurus 3.2, Archelon 4.0, Cretoxyrhina 6)
  Mosasaurus: { kg: 10000, src: 'en Mosasaurus: M. hoffmannii about 11 m and 10 t (Fanti et al. 2014)' },
  Plesiosaurus: { kg: 350, src: 'worked out: no weight is published; its broad flat body (about 1.5 m of trunk, 0.9 m wide, 0.4 m deep) with neck, tail and flippers, at the density of water' },
  Archelon: { kg: 2200, src: 'en Archelon: "weighed around 2.2-3.2 t" (Black Hills Institute); the low end, as the table\'s 4.0 m is the middle of its lengths' },
  Cretoxyrhina: { kg: 2100, src: 'worked out from en Cretoxyrhina: Shimada 2008, 3,400 kg for a 7 m animal, by the cube of the length to the table\'s 6 m' },
};
// (round twelve: where the sea kinds' swimming numbers in species.js come from)
export const SWIM = {
  Mosasaurus: 'cruising 1.2 m/s: worked out. Massare 1988 (Paleobiology 14) put the sustained speeds of the sea reptiles at 1.8-2.7 m/s, "probably too high by as much as a factor of two", mosasaurs the slowest; flat out 7 m/s, worked out: a long-bodied ambush hunter built to accelerate (Massare 1994; en Mosasaurus: Lingham-Soliar 1995). Between breaths 15 minutes: worked out, as large crocodiles today. Live young (fossil mothers with young inside): 4 a litter, 160 kg each, worked out',
  Plesiosaurus: 'cruising 1.5 m/s, a little faster than mosasaurs (Massare 1988, halved as above); flat out 4 m/s, worked out. Between breaths 10 minutes, worked out. Live young: en Plesiosaurus "gave live birth"; one big young at a time, as the Polycotylus mother (O\'Keefe & Chiappe 2011), about 40% of her length: 22 kg',
  Archelon: 'cruising 0.7 m/s and flat out 2.5 m/s, as today\'s leatherback; en Archelon: "probably could not have sustained high speeds" (Wieland 1906). Between breaths 10 minutes, worked out from sea turtles today. Eggs: "several dozens", 80 here, about 50 g each as a leatherback\'s hatchling',
  Cretoxyrhina: 'cruising 12 km/h (3.3 m/s) and bursts of about 70 km/h (19 m/s): Ferron 2017, en Cretoxyrhina. Live young (ovoviviparous, as mackerel sharks today): 2-9 a litter in such sharks, 6 here; 16.3 kg at birth (Shimada 2008)',
};
export const weightOf = (name) => WEIGHTS[name].kg;

// (round sixteen) TOP SPEEDS THAT ARE PUBLISHED, for the table and the labs to show beside the engine's own; the engine does not read
// them (km/h; `walk` a walking speed where one is published). Most species have none: the engine's speed of a species comes from its
// weight and its legs by one rule (legShare, below), and these say whether that lands among the published figures
export const TOPS = {
  Tyrannosaurus: { lo: 18, hi: 40, walk: 4.6, src: 'en Tyrannosaurus: biomechanical models 18-40 km/h, Witton (2025) 25-29 most likely; a preferred walk of 4.6 km/h (2021 study)' },
  Giganotosaurus: { lo: 0, hi: 50, src: 'en Giganotosaurus: Blanco & Mazzetta (2001) at most 14 m/s (50 km/h); Sellers et al. (2017): long-limbed giant theropods may only have walked' },
  Allosaurus: { lo: 30, hi: 55, src: 'en Allosaurus: 30-55 km/h (Christiansen 1998)' },
  Albertosaurus: { lo: 14, hi: 21, src: 'en Albertosaurus: Thulborn (1982) 14-21 km/h; Currie (1998) a high speed plausible for the young' },
  Carnotaurus: { lo: 0, hi: 0, src: 'en Carnotaurus: no figure; a swift runner (Mazzetta et al. 1998), perhaps one of the fastest large theropods (Persons & Currie 2011)' },
  Deinonychus: { lo: 0, hi: 0, walk: 10.1, src: 'en Deinonychus: no top speed; a trackway walked at 10.1 km/h (Kool 1981); not fast for its size (Ostrom 1976)' },
  Coelophysis: { lo: 0, hi: 0, src: 'en Coelophysis: no figure; "a fast, agile runner" (Rinehart et al. 2009)' },
  Diplodocus: { lo: 0, hi: 0, walk: 4.5, src: 'en Diplodocus: walked about 1.24 m/s (4.5 km/h); no top speed' },
  Edmontosaurus: { lo: 45, hi: 57, src: 'en Edmontosaurus: computer models up to 45 km/h; a 715 kg young one 50 km/h on two legs, 57 galloping' },
  Ouranosaurus: { lo: 0, hi: 0, src: 'en Ouranosaurus: no figure; "not a good runner" (Taquet 1976)' },
  Gallimimus: { lo: 42, hi: 56, src: 'en Gallimimus: Thulborn (1982) 42-56 km/h' },
  Compsognathus: { lo: 64, hi: 64, src: 'en Compsognathus: Sellers & Manning (2007) 17.8 m/s (64 km/h), questioned by others' },
  Stegosaurus: { lo: 15.3, hi: 17.9, src: 'en Stegosaurus: 15.3-17.9 km/h at most (Fastovsky & Weishampel 2005)' },
};

// (round sixteen, EACH SPECIES ITS OWN WEIGHT AND SPEED. The game's maker: "each species gets its real weight and length, that sets
// its speed, food and strength". A kind's numbers are its first species' (`real` in species.js: the kind's balance is found on it);
// each other species of the kind differs from it by two shares, and the engine's own rules do the rest:
//   kgShare: its real grown weight against the first species' (food, strength, growing up, eggs, walking cost, top speed by the
//     weight curve, all follow the weight as for any kind);
//   legShare, THE ONE RULE FOR LEGS: of two bodies of the same weight, the one with the longer legs runs and walks faster, by the
//     square root of its hip height (animals that move alike move at speeds in the square root of their leg length: Alexander's
//     rule of equal Froude numbers); a body of another weight has legs longer by the cube root of the weight (the same shape
//     scaled), so only the hip height beyond that counts: legShare = sqrt(hip share / cube root of weight share).
//   The hips are the size table's (sizes.js), each with its source. The first species of a kind: both 1
export const kgShare = (main, form) => (form === main ? 1 : weightOf(form) / weightOf(main));
export const hipOf = (name) => (SIZES[name] && SIZES[name].hip) || 0;
export function legShare(main, form) {
  const hm = hipOf(main), hf = hipOf(form); if (form === main || !hm || !hf) return 1;
  return Math.sqrt(hf / hm / Math.cbrt(kgShare(main, form)));
}

// AN ANIMAL'S LENGTH: its kind's real grown length, by its own weight against the kind's usual grown weight to the
// one-third (a body twice as heavy is 1.26 times as long, as for any body of one shape). `adultKg`: the kind's usual grown
// weight in this run (costs.js adultMass of the kind's own genes). Replaces round one's single power law, which drew a
// short armoured tank 33% too long and a long-neck a fifth too short (SM/DINO_SIZES.md, section 5).
export const lengthOf = (name, kg, adultKg) => realLen(name) * Math.cbrt(Math.max(1e-6, kg) / Math.max(1e-6, adultKg));
// a species' name as the card shows it (the size table's key, but for these)
const SHOW = { Tyrannosaurus: 'Tyrannosaurus rex', Mammal: 'a little mammal of the time' };
export const formName = (name) => SHOW[name] || name;
