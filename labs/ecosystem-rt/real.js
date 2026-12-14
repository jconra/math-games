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

// AN ANIMAL'S LENGTH: its kind's real grown length, by its own weight against the kind's usual grown weight to the
// one-third (a body twice as heavy is 1.26 times as long, as for any body of one shape). `adultKg`: the kind's usual grown
// weight in this run (costs.js adultMass of the kind's own genes). Replaces round one's single power law, which drew a
// short armoured tank 33% too long and a long-neck a fifth too short (SM/DINO_SIZES.md, section 5).
export const lengthOf = (name, kg, adultKg) => realLen(name) * Math.cbrt(Math.max(1e-6, kg) / Math.max(1e-6, adultKg));
// a species' name as the card shows it (the size table's key, but for these)
const SHOW = { Tyrannosaurus: 'Tyrannosaurus rex', Mammal: 'a little mammal of the time' };
export const formName = (name) => SHOW[name] || name;
