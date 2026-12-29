// THE EGGS OF EACH KIND, AND ITS NEST (Mathozoic Island): plain data, read by nests.js, nestwork.js and the game (mathozoic-island/src/eggs.js). README.md, "Nests and eggs".
// WHAT IS KNOWN, and what each was gone by. A nest is known for sure of very few of the island's kinds; the others go by their nearest cousins that have one, or by a guess, said as such:
//   eggs of long-necks (titanosaurs): round, 12 to 15 cm across and up to 22, thirty or so in a pit dug with the hind feet (Auca Mahuida, Chiappe and others 1998; Megaloolithus)
//   duckbills: Hypacrosaurus nearly round, about 20 by 18.5 cm, in rounds of up to 22 (Horner and Currie 1994); Maiasaura's nests were bowls of mud about 2 m wide with rotting plants over the eggs to warm them (Horner and Makela 1979)
//   egg thieves (Oviraptor, Citipati): long as a loaf, about 18 by 7 cm, laid two by two in a ring round the mother, who sat in the middle with her arms over them (Norell and others 1995); blue-green (Wiemann and others 2017)
//   Deinonychus: an egg about 7 cm thick lay under a grown one (Grellet-Tinner and Makovicky 2006); long, as its cousins'; blue-green too by the same colours found in the shells of its family (Wiemann and others 2018)
//   horned ones: Protoceratops laid oval, soft-shelled eggs of about 12 cm in a round nest (Norell and others 2020). No nest of a Triceratops is known: a guess, bigger with the animal
//   the ostrich dinosaurs, plated, armoured and dome-headed ones: no egg is known for sure. Guesses: long ones for the first, after its cousins; plain ovals for the rest. Shells of plant eaters were white or cream as far as is known, and the soil stains them
// DAYS. Growth lines in the teeth of unhatched babies: Protoceratops 83 days, Hypacrosaurus 171 (Erickson and others 2017); Troodon 74 (Varricchio and others 2018); long-necks perhaps 65 to 82 (Ruxton and others 2014). `real`: as months in words
// WARMTH. Shells of long-necks of the titanosaurs grew at 38 °C (100 °F), of egg thieves at 32 °C (90 °F) (Eagle and others 2015); the rest are put between, as crocodiles and birds keep theirs (30 to 38 °C). Told in °F, as the island's weights are in pounds
//
// form: the shape's: 'round', 'oval' or 'long'; long, wide: metres; colour, spot: the shell and what stains it; born: how long the baby is as it comes out, nose to tail, metres: as long as it can be curled up in there, all of it (mathozoic-island/src/curl.js, and its test), and it grows from that to the island's own size in its first day; eggs: how many lie there; nest: 'ring' (each lies outward, two by two), 'round' (a round of them standing in the bowl) or 'heap' (under leaves, a few showing);
// bowl: metres from its middle to the top of its rim, rim: how high that stands; days: the island's days in an incubator, a STAND-IN: 2 for the small, 3 between, 4 for the big; likes: °F; lb: an egg's weight; far: how far from the lab the island keeps one, metres
export const EGGS = {
  horned:    { long: 0.23, wide: 0.175, born: 0.317, form: 'oval',  colour: '#e6d8ba', spot: '#a98d62', eggs: 9,  nest: 'round', bowl: 1.0,  rim: 0.24, days: 4, likes: 95,  lb: 9, far: [70, 130],  real: 'about 3 months', by: 'cousin' },
  duckbill:  { long: 0.2,  wide: 0.18,  born: 0.355, form: 'round', colour: '#ddd0b4', spot: '#8d7a58', eggs: 11, nest: 'heap',  bowl: 1.05, rim: 0.3,  days: 3, likes: 97,  lb: 8, far: [90, 170],  real: 'almost 6 months', by: 'known' },
  runner:    { long: 0.17, wide: 0.08,  born: 0.254, form: 'long',  colour: '#cfcbb4', spot: '#8b8a70', eggs: 12, nest: 'ring',  bowl: 0.62, rim: 0.15, days: 2, likes: 93,  lb: 1, far: [80, 160],  real: 'about 2 and a half months', by: 'guess' },
  domehead:  { long: 0.13, wide: 0.1,   born: 0.247, form: 'oval',  colour: '#e2d2b4', spot: '#9b7d55', eggs: 8,  nest: 'round', bowl: 0.52, rim: 0.14, days: 2, likes: 93,  lb: 2, far: [110, 210], real: 'about 3 months', by: 'guess' },
  clubtail:  { long: 0.18, wide: 0.145, born: 0.315, form: 'oval',  colour: '#d9c8a6', spot: '#8c7350', eggs: 9,  nest: 'heap',  bowl: 0.85, rim: 0.22, days: 3, likes: 95,  lb: 5, far: [130, 240], real: 'about 4 months', by: 'guess' },
  plateback: { long: 0.19, wide: 0.15,  born: 0.309, form: 'oval',  colour: '#e0d3b8', spot: '#94805a', eggs: 9,  nest: 'heap',  bowl: 0.85, rim: 0.2,  days: 3, likes: 95,  lb: 5, far: [150, 270], real: 'about 4 months', by: 'guess' },
  eggthief:  { long: 0.18, wide: 0.072, born: 0.191, form: 'long',  colour: '#5f9a94', spot: '#3f6f6c', eggs: 14, nest: 'ring',  bowl: 0.6,  rim: 0.16, days: 2, likes: 90,  lb: 1, far: [160, 290], real: 'about 2 and a half months', by: 'known' },
  longneck:  { long: 0.19, wide: 0.18,  born: 0.45, form: 'round', colour: '#dccdb0', spot: '#93795a', eggs: 13, nest: 'heap',  bowl: 0.95, rim: 0.26, days: 4, likes: 100, lb: 8, far: [190, 330], real: 'about 2 and a half months', by: 'known' },
  raptor:    { long: 0.16, wide: 0.07,  born: 0.216, form: 'long',  colour: '#6f9d9a', spot: '#47706f', eggs: 8,  nest: 'ring',  bowl: 0.55, rim: 0.14, days: 2, likes: 92,  lb: 1, far: [240, 400], real: 'about 2 and a half months', by: 'known', meat: true },
};
export const KINDS = Object.keys(EGGS), STAY = 2;          // (STAY: as many always lie on in a nest: labs/ecosystem-rt/eggs.js LEFT)
// THE SHAPE of an egg of a kind: how wide it is, a share of its widest, at t along it (0 the blunt end, 1 the sharper), the long way up. A long one is a loaf, its two ends nearly alike; an oval one is an egg
const SHARP = { round: 0.02, oval: 0.12, long: 0.07 }, FULL = { round: 1, oval: 1, long: 0.8 };
export function girth(form, t) { const x = 2 * t - 1, e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x), 2 / FULL[form] )), 0.5); return e * (1 - SHARP[form] * x - SHARP[form] * 0.6 * (x * x - 0.33)); }
// WHERE EACH EGG LIES, by its number: { u, a (its place in the bowl), lie (0 standing on its end, 1 lying), turn, deep (a share of its thickness in the ground) }
const dice = (n, s = 1) => { const v = Math.sin(n * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v); };
export function layOf(kind, i) {
  const E = EGGS[kind], s = i + 1; if (E.nest === 'ring') { const n = Math.ceil(E.eggs / 2), pair = Math.floor(i / 2), a = pair / n * Math.PI * 2, off = (i % 2 ? 1 : -1) * E.wide * 0.62; return { x: Math.cos(a) * (E.bowl * 0.56) - Math.sin(a) * off, z: Math.sin(a) * (E.bowl * 0.56) + Math.cos(a) * off, lie: 1.18 + 0.12 * dice(s, 5), turn: a + (dice(s, 6) - 0.5) * 0.14, deep: 0.36 }; }
  // (a round of them, the last ones laid in the middle on top)
  const inner = E.eggs > 8 ? 3 : 1, out = E.eggs - inner, ring = i < out, n = ring ? out : inner, j = ring ? i : i - out, R = ring ? Math.max(E.bowl * 0.5, out * E.wide * 1.16 / (2 * Math.PI)) : inner > 1 ? E.wide * 0.68 : 0, a = j / n * Math.PI * 2 + (ring ? 0 : 0.5) + (dice(s, 2) - 0.5) * 0.12; return { x: Math.cos(a) * R, z: Math.sin(a) * R, lie: 0.35 + 0.55 * dice(s, 3), turn: a + (dice(s, 4) - 0.5) * 1.2, deep: 0.42 };
}
