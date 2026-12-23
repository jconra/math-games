// THE CATS AND DOGS: the game's maker's 24 models (12 cats, 12 dogs, made in Tripo and rigged with the shared 22 clips:
// SM/rigs/dino-1/dino.py), with plain names and how big each really is. Pure data and one rule, no three.js.
//   shoulder: the height at the top of the shoulders (the withers) of a grown one, metres: the size every breed standard
//     gives. A model is drawn at that height (sizeOf, below), as the Dino Models Lab grows its animals by their heights
//     (labs/dino-models/sizes.js): so it stands right beside a person, and its length is what its shape then gives (the
//     models are a little chunkier than the real animals, so most are drawn a little shorter than the real length).
//   len: the real length, nose to the root of the tail (a cat) or, for a dog, the body from the point of the shoulder to
//     the point of the buttock where the breed standard gives it (by its proportion to the height); null where none does.
//   src: where the figures come from (en = English Wikipedia's page; AKC / FCI = the breed's standard).
// The twelve cats are one model with twelve coats (measured: the very same shape), all ordinary house cats; the small grey
// one (the galley's, as the station's announcement has it: src/announce.js 'cat') is drawn at the low end of a cat's height.
const CAT = 'en Cat: a house cat is typically 23-25 cm at the shoulder and 46 cm long, head and body, with a tail of about 30 cm';
export const PETS = [
  { id: 'SolidGreyCat', name: 'Small grey cat', kind: 'cat', shoulder: 0.23, len: 0.46, src: CAT + ' (the small grey cat: the low end, 23 cm)' },
  { id: 'GreyTabbyCat', name: 'Grey tabby cat', kind: 'cat', shoulder: 0.24, len: 0.46, src: CAT },
  { id: 'BlackCat', name: 'Black cat', kind: 'cat', shoulder: 0.24, len: 0.46, src: CAT },
  { id: 'WhiteCat', name: 'White cat', kind: 'cat', shoulder: 0.24, len: 0.46, src: CAT },
  { id: 'TuxedoCat', name: 'Tuxedo cat', kind: 'cat', shoulder: 0.24, len: 0.46, src: CAT },
  { id: 'BrownTabbyCat', name: 'Brown tabby cat', kind: 'cat', shoulder: 0.24, len: 0.46, src: CAT },
  { id: 'RedTabbyCat', name: 'Ginger tabby cat', kind: 'cat', shoulder: 0.24, len: 0.46, src: CAT },
  { id: 'CalicoCat', name: 'Calico cat', kind: 'cat', shoulder: 0.24, len: 0.46, src: CAT },
  { id: 'TortoiseshellCat', name: 'Tortoiseshell cat', kind: 'cat', shoulder: 0.24, len: 0.46, src: CAT },
  { id: 'SpottedCat', name: 'Spotted cat', kind: 'cat', shoulder: 0.24, len: 0.46, src: CAT },
  { id: 'BrownWhiteCat', name: 'Brown and white cat', kind: 'cat', shoulder: 0.24, len: 0.46, src: CAT },
  { id: 'YellowWhiteCat', name: 'Ginger and white cat', kind: 'cat', shoulder: 0.24, len: 0.46, src: CAT },
  { id: 'Chihuahua', name: 'Chihuahua', kind: 'dog', shoulder: 0.20, len: null, src: 'en Chihuahua (dog): 15-23 cm at the withers' },
  { id: 'Dachshund', name: 'Dachshund', kind: 'dog', shoulder: 0.23, len: 0.40, src: 'en Dachshund: the standard size 20-27 cm at the withers; FCI 148: height to body length about 1 to 1.7-1.8' },
  { id: 'ScottishTerrier', name: 'Scottish Terrier', kind: 'dog', shoulder: 0.255, len: null, src: 'en Scottish Terrier: about 25.4 cm (10 in) at the withers' },
  { id: 'Corgi', name: 'Corgi', kind: 'dog', shoulder: 0.27, len: null, src: 'en Pembroke Welsh Corgi: 25-30 cm at the withers' },
  { id: 'FrenchBulldog', name: 'French Bulldog', kind: 'dog', shoulder: 0.30, len: null, src: 'en French Bulldog: 28-33 cm at the withers' },
  { id: 'Beagle', name: 'Beagle', kind: 'dog', shoulder: 0.37, len: null, src: 'en Beagle: 33-41 cm at the withers (AKC: two sizes, under 13 in and 13-15 in)' },
  { id: 'BostonTerrier', name: 'Boston Terrier', kind: 'dog', shoulder: 0.40, len: null, src: 'en Boston Terrier: 38-43 cm at the withers' },
  { id: 'BorderCollie', name: 'Border Collie', kind: 'dog', shoulder: 0.52, len: 0.56, src: 'en Border Collie: 46-56 cm at the withers (FCI 297: dogs 53 cm, bitches a little less; body slightly longer than the height)' },
  { id: 'Husky', name: 'Siberian Husky', kind: 'dog', shoulder: 0.55, len: 0.58, src: 'en Siberian Husky: dogs 53-60 cm, bitches 50-56 cm at the withers (AKC: body slightly longer than the height)' },
  { id: 'Labrador', name: 'Labrador', kind: 'dog', shoulder: 0.58, len: null, src: 'en Labrador Retriever: dogs 57-62 cm, bitches 55-60 cm at the withers' },
  { id: 'GermanShepherd', name: 'German Shepherd', kind: 'dog', shoulder: 0.60, len: 0.68, src: 'en German Shepherd: dogs 60-65 cm, bitches 55-60 cm at the withers (FCI 166: body 10-17 % longer than the height)' },
  { id: 'Rottweiler', name: 'Rottweiler', kind: 'dog', shoulder: 0.63, len: null, src: 'en Rottweiler: dogs 61-69 cm, bitches 56-63 cm at the withers' },
];
export const PET = Object.fromEntries(PETS.map((p) => [p.id, p]));
// the galley's own: always on the station (the announcement: "Would the owner of a small grey cat please collect it
// from the galley. Again.")
export const GALLEY_CAT = 'SolidGreyCat';

// HOW BIG TO DRAW A MODEL: metres per unit of the model, so the top of its shoulders stands at the real height.
// m: the model's measures (models.js MODELS[id]: withers in its own units)
export const sizeOf = (id, m) => PET[id].shoulder / m.withers;

// THE PETS' FILES AND THEIR VERSIONS (as the Dino Lab's labs/dino/bodies.js MODEL_VERSION): a model's file changed under
// the same name would be served stale from a player's browser, so each file is asked for with its version in its
// address; the game (src/pets/pets.js) and the Pets Lab both ask through petFile. A model not listed is version 1 (no
// version in its address). Move a model's number up whenever its file in assets/pets/ changes.
// 2: PETS 2, the line down the middle of the back painted out of the coat (SM/rigs/pets-2/tools/mend.py)
// +1: PETS ANIM 1, every pet: its new clips added (Bound; PawsUp, PawsUpHold, PawsDown for the small dogs), all else as it was
// +1: PETS 3, every pet: the long steps (PETS ANIM 1's WalkLong and TrotLong) as its Walk and Run, the old ones taken out
// +1: PETS 9, the pets whose hind legs' skin weights changed (all but the Scottish Terrier, Corgi, Beagle and Rottweiler)
// +1: PETS 10, the pets whose front legs' skin weights changed (all but the Scottish Terrier, Chihuahua, Boston Terrier, Border
//     Collie and German Shepherd)
// +1: PETS 11, the Chihuahua, German Shepherd and Boston Terrier: their front legs' skin weights, each fitted by itself
// +1: PETS 12, the Border Collie (its front legs' skin weights; its elbows held out as it goes) and the Scottish Terrier (its legs)
// +1: PETS 13, every pet: a leg's swing through its Walk, Run and Bound drawn smooth (no snap back before it comes forward)
export const MODEL_VERSION = {
  BlackCat: 7, BrownTabbyCat: 7, BrownWhiteCat: 7, CalicoCat: 7, GreyTabbyCat: 7, RedTabbyCat: 7, SolidGreyCat: 7,
  SpottedCat: 7, TortoiseshellCat: 7, TuxedoCat: 7, WhiteCat: 7, YellowWhiteCat: 7, Husky: 7,
  Chihuahua: 6, Dachshund: 6, ScottishTerrier: 5, Corgi: 5, FrenchBulldog: 6, Beagle: 5, BostonTerrier: 6, BorderCollie: 6,
  Labrador: 6, GermanShepherd: 6, Rottweiler: 5,
};
export const petFile = (id) => id + '.glb' + (MODEL_VERSION[id] > 1 ? '?v=' + MODEL_VERSION[id] : '');
