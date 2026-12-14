// THE FLOWER CLASS: a flower described by its parts, so a new flower is data, not code. No three.js here.
//
// THE RULE (FLORA MAKER, the game's maker's words: "every single variable and function that is used to make a flower
// [is] exposed to the flower generating constructor"): whatever a new flower needs becomes a SETTING of the flower
// recipe, with a default equal to what every flower had before, a line in FLOWER_SETTINGS below, and a test that it
// changes the flower. Never a number fixed inside the code that one flower would want different. A named flower is only
// a recipe of settings: start from one (flowerOf('tulip')) and change any of them ({ ...FLOWERS.tulip, petals: 8 }).
//
//   FLOWERS                 the named flowers (daisy, rose, lupine ...)
//   FLOWER_SETTINGS         every setting, its default and a one-line note (the Flower Maker window is built from it)
//   flowerOf(name | recipe) a flower recipe with every part filled in
//   randomFlower(seed)      a flower for another world: shape, colours and how it is carried picked at random
//   asPlant(flower)         the flower alone on its stalk, as a plant recipe (so every quality tier and triangle budget
//                           of the flora class works on a flower too)
//   carry(flower, end, R)   the heads one stem end carries: single, a spike, a cluster, a spray, a ball
//   emitHead(geo, T, flower, head, detail, uv)   one head into a plant's own geometry (so a bush and its hundreds of
//                           flowers are one draw call), from a few dozen triangles down to a two-triangle speck
//
// A flower recipe:
//   shape    'ring' (rays round a disc: daisy, sunflower; several rings make a pompom), 'cup' (a few broad petals),
//            'rose' (many petals in a spiral, tight in the middle), 'bell' (petals joined, hanging), 'trumpet' (a tube
//            flaring to a mouth)
//   size     the open flower's width in metres;  deep: a bell's or trumpet's length as a share of its width
//   petals, rings, petal ('ray' | 'round' | 'notch' | 'point': which petal picture), wide (petal width / length)
//   extra    more layers of petals inside (a columbine's white cup, a daffodil's trumpet): each { shape, ... } like a flower
//   centre   { kind: 'disc' | 'stamens' | 'none', size (share of the width), high }
//   sepals   how many green sepals behind (0: none);  bracts: rings of pointed green bracts behind a disc flower
//   colours  { tip, base (the throat), streak, centre, centre2, back }
//   stageVary how far each head's bloom differs from the plant's (0.3 when not given: some half open; small: all open
//            together, as a marsh marigold's open stars)
//   carry    { how: 'single' | 'spike' | 'cluster' | 'spray' | 'ball', n, len (share of the stem), radius, nod (radians
//            the head hangs over), flat }
// Every petal bends along its length (its profile) and the broad ones are cupped across; a head has a bud, an open and a
// faded form (stage 0..2), and behind it sepals or bracts, so its back reads as a flower too.
import { HEADS2, HEADS3, HEADS4, HEADS5, HEADS6, HEADS7 } from './cells.js?v=40';
const TAU = Math.PI * 2, GOLD = 2.399963;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], mad = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => t * t * (3 - 2 * t);
const side = (d) => norm(Math.abs(d[1]) > 0.95 ? cross(d, [1, 0, 0]) : cross(d, [0, 1, 0]));
export function rnd(seed) { let a = (seed * 2654435761 + 11) >>> 0; const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.range = (lo, hi) => lo + (hi - lo) * f(); return f; }
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)], unhex = (c) => '#' + c.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
const mixHex = (a, b, t) => { const p = hex(a), q = hex(b); return unhex([lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)]); };

// the petal pictures: six to the 'petals' cell (three across, two down), eight more to 'petals2' (four across, two down)
const PIC = { ray: [0, 0], round: [1, 0], notch: [2, 0], point: [0, 1], stamens: [1, 1], sepal: [2, 1] };
const PIC2 = { ruffle: [0, 0], spoon: [1, 0], lip: [2, 0], cupTop: [3, 0], roseTop: [0, 1], tepal: [1, 1], inner: [2, 1], pompomTop: [3, 1] };
const picRect = (uv, name) => { if (HEADS5[name]) return headRect(uv, name); const two = PIC2[name], rect = two ? uv.petals2 : uv.petals, [i, j] = two || PIC[name] || PIC.round, nx = two ? 4 : 3, w = (rect[2] - rect[0]) / nx, h = (rect[3] - rect[1]) / 2, m = 0.05; return [rect[0] + (i + m) * w, rect[1] + (j + m) * h, rect[0] + (i + 1 - m) * w, rect[1] + (j + 1 - m) * h]; };
// whole heads from the side, seven columns to the 'heads' cell: [column, top, bottom] (shares of the cell's height)
const HEADS = { thistle: [0, 0, 1], lupine: [1, 0, 1], brush: [2, 0, 1], bells: [3, 0, 1], umbel: [4, 0, 0.5], bell: [4, 0.5, 1], ball: [5, 0, 0.5], tuft: [6, 0, 0.5], bulb: [6, 0.5, 1] };
const headRect = (uv, name) => { if (HEADS7[name]) { const [a, b, c, e] = HEADS7[name], r = uv.heads7; return [lerp(r[0], r[2], a + 0.01), lerp(r[1], r[3], c + 0.004), lerp(r[0], r[2], b - 0.01), lerp(r[1], r[3], e - 0.004)]; }          // (FLORA VINES: the seventh sheet)
  if (HEADS5[name]) { const [a, b, c, e] = HEADS5[name], r = uv.heads5; return [lerp(r[0], r[2], a + 0.006), lerp(r[1], r[3], c + 0.006), lerp(r[0], r[2], b - 0.006), lerp(r[1], r[3], e - 0.006)]; } if (HEADS6[name]) { const [a, b, c, e] = HEADS6[name], r = uv.heads6; return [lerp(r[0], r[2], a + 0.01), lerp(r[1], r[3], c + 0.006), lerp(r[0], r[2], b - 0.01), lerp(r[1], r[3], e - 0.006)]; }          // (FLORA FLOWERS 2: the fifth sheet, `heads5`, on the atlas's second page); (FLORA JUNGLE: the sixth sheet, `heads6`)
  if (HEADS4[name]) { const [a, b, c, e] = HEADS4[name], r = uv.heads4; return [lerp(r[0], r[2], a + 0.01), lerp(r[1], r[3], c + 0.006), lerp(r[0], r[2], b - 0.01), lerp(r[1], r[3], e - 0.006)]; }          // (FLORA GROUND: the fourth sheet, `heads4`, on the atlas's second page)
  if (HEADS3[name]) { const [a, b, c, e] = HEADS3[name], r = uv.heads3; return [lerp(r[0], r[2], a + 0.01), lerp(r[1], r[3], c + 0.006), lerp(r[0], r[2], b - 0.01), lerp(r[1], r[3], e - 0.006)]; }          // (FLORA SHRUBS: the third sheet, `heads3`)
  if (HEADS2[name]) { const [a, b, c, e] = HEADS2[name], r = uv.heads2; return [lerp(r[0], r[2], a + 0.01), lerp(r[1], r[3], c + 0.006), lerp(r[0], r[2], b - 0.01), lerp(r[1], r[3], e - 0.006)]; }          // (FLORA NEW 1: the second sheet of heads, `heads2`)
  const [i, t0, t1] = HEADS[name] || HEADS.ball, r = uv.heads, w = (r[2] - r[0]) / 7; return [r[0] + (i + 0.02) * w, lerp(r[1], r[3], t0 + 0.012), r[0] + (i + 0.98) * w, lerp(r[1], r[3], t1 - 0.012)]; };
export const FLOWER_CELLS = ['petals', 'petals2', 'heads', 'head', 'bloom', 'blossom', 'corymb', 'heads2'];
// A head is MODELLED (petal by petal) only when it is big on its plant and the detail is high (the Gaming tier, close);
// below this it is a card or two carrying a painted picture of the whole head. A flower with `card` is cards at every tier.
export const MODELLED_FROM = 0.72;          // (a flower's `modelFrom` sets its own: the columbine's heads are modelled from Normal up, so Normal shows the flower Gaming does: FLORA NEW 1)
// A flat or open head (ring, cup) drawn as one picture from above swings only this far towards the viewer when seen edge-on (the shader reads the
// length of its facing: 1 swings all the way, as a leaf card; 0.5 not at all). All the way, a daisy seen from the side was a
// big white disc where the modelled daisy above it is a thin ring of petals (FLORA LOD).
export const FACE_SWING = 0.62;
// NO GLOW: a head's shading is baked into its corners (a class default, so every flower has it). A real head is in its own
// shade at its heart, at the foot of its petals and underneath, and light does not shine through it as through a thin
// leaf: `heart` the light at a petal's foot (its tip is 1), `foot` at the bottom of a head drawn as crossed cards, `mouth`
// at the open lower end of a hanging bell, `through` how much of a leaf's light-through a head keeps. (grow.js reads
// `through` for every corner of a head, which it knows by its own kind, 4.)
export const SHADE = { heart: 0.42, foot: 0.48, mouth: 0.62, through: 0.3 };          // (a flower's own `shade` overrides any of these)
// THE PARTS OF A FLOWER, for a tint: each corner says which it is (grow.js keeps it with the glow in the corner's spare
// byte), so the shader can colour a copy's leaves and its flowers apart. 0 green (leaves, sepals, buds, stems), 1 petals
// (their colours in the first two), 2 the middle (disc, stamens, filaments, pistil: never tinted), 3 fruit and seed
// heads, 4 petals painted in the third colour (the small whole-flower pictures from above, where the first two are the
// middle's)
export const PART = { green: 0, petals: 1, centre: 2, fruit: 3, petalsC: 4 };
// the defaults of every grouped setting (flowerOf fills a flower's own over them); each was a number fixed in the code
const GROUPS = {
  shade: SHADE,
  sepal: { len: 0.5, budLen: 0.75, wide: 0.55, open: 1.85, shut: 0.14, turn: 0.3 },
  bract: { len: null, wide: 0.62, n: null, spread: 0.25 },
  filaments: { n: 0, len: 0.55, width: 0.035, anther: 0.07, spread: 0.55, lean: 0.5 },
  pistil: { len: 0, width: 0.05, stigma: 0.12, lobes: 3 },
  fade: { brown: 0.85, shrink: 0.8, drop: 2, cards: false },
  bud: { width: 1, len: 1, green: 1, sides: null },
  jitter: { len: [0.92, 1.06], prof: 0.07, turn: 0.12 },
  glow: { petals: 0, centre: 0, fruit: 0, green: 0 },
};
// EVERY SETTING OF A FLOWER: [name, default, kind, low, high, note, test]. kind: 'n' a number, 'i' a whole number, 'c' a
// colour, 'p' one of `low` (a list), 'b' yes or no, 'x' a list or object (written as text). A default of null means "the
// shape's own" (shapeDefault gives it). `test`: [a named flower, a value, { quality, bloom }] that the tests grow to show
// the setting changes the flower's shape or colour.
const PICS = ['ray', 'round', 'notch', 'point', 'ruffle', 'spoon', 'lip', 'tepal', 'inner', 'spotted', 'fall'];
const TOPS = ['bloom', 'head', 'cupTop', 'roseTop', 'pompomTop', 'columbineTop', 'turkTop', 'irisTop', 'cosmosTop', 'susanTop'];
const HEADPICS = ['thistle', 'lupine', 'brush', 'bells', 'umbel', 'bell', 'ball', 'tuft', 'raceme', 'cattail', 'clock', 'thyrse', 'mophead', 'truss', 'heathSpike', 'fireSpike', 'lobster', 'hyaSpike', 'wisteria', 'grapes'];
const BELLPICS = ['bell', 'tube', 'bellNarrow', 'locket', 'trumpetSide'];          // (FLORA FLOWERS 2: a bell's or a trumpet's picture from the side)
const G = { quality: 'gaming' }, N = { quality: 'normal' };
export const FLOWER_SETTINGS = [
  // the head's shape and size
  ['shape', 'ring', 'p', ['ring', 'cup', 'rose', 'pompom', 'goblet', 'bell', 'trumpet'], null, 'How the petals are set: rays round a disc (ring), a few broad petals (cup), a spiral (rose), a ball (pompom), out-up-in (goblet), joined and hanging (bell), a tube flaring to a mouth (trumpet).', ['daisy', 'cup', G]],
  ['size', 0.05, 'n', 0.005, 0.6, 'The open flower\'s width, in metres.', ['daisy', 0.1, G]],
  ['deep', null, 'n', 0.2, 3, 'A bell\'s or trumpet\'s length, as a share of its width (bell 1.1, trumpet 1.5).', ['lily', 2, G]],
  ['petals', null, 'i', 1, 60, 'How many petals in a ring (ring 21, cup 5, rose 7, pompom 12, goblet 6, bell 5, trumpet 6).', ['daisy', 10, G]],
  ['rings', null, 'i', 1, 8, 'Rings of petals, one inside the next (1; a rose or a pompom 6).', ['daisy', 2, G]],
  ['petal', null, 'p', PICS, null, 'The petal picture (card type): ray, round, notched, pointed, ruffled, spoon, lip, tepal, inner.', ['daisy', 'round', G]],
  ['wide', null, 'n', 0.05, 2, 'A petal\'s width as a share of its length (ring 0.36, cup 1.1, goblet 0.85, bell and trumpet 0.9).', ['daisy', 0.2, G]],
  ['petalLen', 1, 'n', 0.3, 2.5, 'Every petal\'s length, times this.', ['daisy', 1.5, G]],
  ['cup', null, 'n', 0, 1, 'How far each petal is cupped across (ring 0, cup 0.32, rose 0.4).', ['wildRose', 0.7, G]],
  ['profile', null, 'x', null, null, 'A petal\'s bend along its length: its angle from the flower\'s axis at each piece, in radians (0 up the axis, 1.57 flat out, more: bent back). A ring\'s is [1.42, 1.66].', ['daisy', [0.6, 1.1], G]],
  ['roll', null, 'n', 0, 1, 'How far each petal is turned about its own length, at random (a rose 0.14).', ['daisy', 0.5, G]],
  ['layers', null, 'x', null, null, 'The petals ring by ring, written out ([{ n, pic, prof, wide, cup, len, turn, at (angles: a flower with a top and a bottom), twist (each petal turned that far about its length) }]): instead of the shape\'s own.', ['daisy', [{ n: 8, pic: 'round', prof: [1.2, 1.5], wide: 1, cup: 0.2 }], G]],
  ['extra', null, 'x', null, null, 'More petals inside, each { size, layers, colours } (a columbine\'s white cup, a daffodil\'s trumpet).', ['daisy', [{ size: 0.03, layers: [{ n: 5, pic: 'round', prof: [0.5, 0.3], wide: 1, cup: 0.35 }], colours: { tip: '#ff8800', base: '#ffaa00' } }], G]],
  ['fixed', false, 'b', null, null, 'The flower has a top and a bottom that stay the world\'s way up (a violet).', ['daisy', true, G]],
  ['modelled', true, 'b', null, null, 'Modelled petal by petal at the top detail (off: a painted picture at every tier).', ['daisy', false, G]],
  ['simpleBelow', 0, 'n', 0, 1, 'Below what detail each modelled petal is one flat piece, its bends averaged (0: never). For a head modelled at every tier.', ['birdOfParadise', 0, { quality: 'map' }]],
  ['modelFrom', 0.72, 'n', 0, 1, 'From what detail the head is modelled petal by petal (below: a painted picture of the head).', ['daisy', 0.3, N]],
  ['faceSwing', 0.62, 'n', 0.5, 1, 'How far a flat head\'s picture turns to face the viewer when seen edge-on (0.5 not at all, 1 all the way).', ['daisy', 1, { quality: 'potato' }]],
  ['top', null, 'p', TOPS, null, 'The picture of the head from above, used where it is not modelled (ring: bloom, cup: cupTop, rose: roseTop, pompom: pompomTop).', ['daisy', 'cupTop', N]],
  ['topScale', 1, 'n', 0.3, 2, 'That picture\'s size, times this.', ['daisy', 1.4, N]],
  ['topDeep', null, 'n', -0.5, 1, 'How deep that picture is bowed (ring 0.12, cup 0.22, goblet 0.5, pompom -0.3).', ['daisy', 0.5, N]],
  ['topBase', null, 'c', null, null, 'That picture\'s foot colour (else the inner colour).', ['violet', '#ff0000', N]],
  ['topThird', null, 'c', null, null, 'That picture\'s third colour (else the middle\'s light colour).', ['violet', '#00ff00', N]],
  ['hang', null, 'x', null, null, 'A head that hangs with its petals curled right back into a ball (a tiger lily\'s), where it is a picture: { side (its picture from the side, hanging), h, w (its size, in head sizes), up (how far the stalk\'s end is down it), top, at (the ball from above: its size, how far down) }, in place of a face.', ['tigerLily', { side: 'tube' }, N]],          // (FLORA FLOWERS 2 FIX)
  // colours
  ['colours.tip', '#f4f1e6', 'c', null, null, 'The outer colour: the petals at their tips.', ['daisy', '#ff2040', G]],
  ['colours.base', '#e9e4cf', 'c', null, null, 'The inner colour: the petals at their foot, the throat.', ['daisy', '#2040ff', G]],
  ['colours.streak', '#c9b46a', 'c', null, null, 'Streaks and lines fanning from the throat (also the stamens\' threads).', ['wildRose', '#00ff00', G]],
  ['colours.centre', '#b8881a', 'c', null, null, 'The middle\'s dark colour (a disc, the stamens).', ['daisy', '#ff00ff', G]],
  ['colours.centre2', '#e8c63a', 'c', null, null, 'The middle\'s light colour.', ['daisy', '#00ffff', G]],
  ['colours.back', '#4f7a34', 'c', null, null, 'The sepals\' and bracts\' colour (the green behind the flower).', ['daisy', '#ff0000', G]],
  ['colours.sepal', null, 'c', null, null, 'The green of a bud (else the sepals\' colour if green, else a leaf green).', ['daisy', '#a02020', { quality: 'gaming', bloom: 0.2 }]],
  ['colours.faded', '#6e5232', 'c', null, null, 'The brown a petal turns as it fades.', ['daisy', '#2020a0', { quality: 'gaming', bloom: 1.4 }]],
  ['colours.filament', null, 'c', null, null, 'The filaments\' colour (else the middle\'s dark colour).', ['lily', '#ff0000', G, { filaments: { n: 6 } }]],
  ['colours.anther', null, 'c', null, null, 'The anthers\' colour, on the filaments\' tips (else the middle\'s light colour).', ['lily', '#ff0000', G, { filaments: { n: 6 } }]],
  ['colours.pistil', null, 'c', null, null, 'The pistil\'s colour (else a pale green).', ['lily', '#ff0000', G, { pistil: { len: 0.6 } }]],
  ['colours.stigma', null, 'c', null, null, 'The stigma\'s colour (else the middle\'s light colour).', ['lily', '#ff0000', G, { pistil: { len: 0.6 } }]],
  ['vary', 0.5, 'n', 0, 1, 'How far no two heads on a plant are one colour (each a little deeper or paler).', ['daisy', 0, G]],
  // the middle
  ['centre.kind', null, 'p', ['disc', 'stamens', 'none'], null, 'The middle: a domed disc (ring flowers), a tuft of stamens (cups), or none (bells, roses).', ['daisy', 'stamens', G]],
  ['centre.size', 0.3, 'n', 0, 1, 'The middle\'s width, as a share of the flower\'s.', ['daisy', 0.6, G]],
  ['centre.high', 0.35, 'n', 0, 2, 'How high a disc is domed, as a share of its width.', ['daisy', 1.4, G]],
  ['centre.lift', 0.1, 'n', 0, 1, 'How far the stamens\' picture stands above the middle, as a share of the flower\'s width.', ['wildRose', 0.4, G]],
  ['centre.flat', false, 'b', null, null, 'The stamens as one flat picture (off: and a second standing in it).', ['wildRose', false, G]],
  ['filaments.n', 0, 'i', 0, 60, 'Filament number: the stamens modelled one by one, each a thread with an anther on its tip (0: none).', ['lily', 6, G]],
  ['filaments.len', 0.55, 'n', 0.05, 2, 'Filament size: their length, as a share of the flower\'s radius.', ['lily', 1, G, { filaments: { n: 6 } }]],
  ['filaments.width', 0.035, 'n', 0.005, 0.2, 'How thick a filament is, as a share of the radius.', ['lily', 0.1, G, { filaments: { n: 6 } }]],
  ['filaments.anther', 0.07, 'n', 0, 0.4, 'The anther\'s size on each tip, as a share of the radius.', ['lily', 0.2, G, { filaments: { n: 6 } }]],
  ['filaments.spread', 0.55, 'n', 0, 1.5, 'How wide the filaments stand at their feet, as a share of the middle.', ['lily', 1.2, G, { filaments: { n: 6 } }]],
  ['filaments.lean', 0.5, 'n', 0, 1.5, 'How far they lean out from the axis (radians).', ['lily', 1.1, G, { filaments: { n: 6 } }]],
  ['pistil.len', 0, 'n', 0, 2, 'Pistil size: the middle column\'s length, as a share of the radius (0: none).', ['lily', 0.8, G]],
  ['pistil.width', 0.05, 'n', 0.005, 0.4, 'The pistil\'s thickness, as a share of the radius.', ['lily', 0.15, G, { pistil: { len: 0.6 } }]],
  ['pistil.stigma', 0.12, 'n', 0, 0.6, 'Stigma size: its lobes on top of the pistil, as a share of the radius.', ['lily', 0.3, G, { pistil: { len: 0.6 } }]],
  ['pistil.lobes', 3, 'i', 1, 12, 'How many lobes the stigma has.', ['lily', 6, G, { pistil: { len: 0.6 } }]],
  // behind the head
  ['sepals', 5, 'i', 0, 12, 'How many green sepals behind the petals (0: none).', ['daisy', 8, { quality: 'gaming' }, { bracts: 0 }]],
  ['sepal.len', 0.5, 'n', 0.05, 2, 'Sepal size: an open flower\'s sepals\' length, as a share of the radius.', ['wildRose', 1, G]],
  ['sepal.budLen', 0.75, 'n', 0.05, 2, 'The sepals\' length round a bud.', ['wildRose', 1.4, { quality: 'gaming', bloom: 0.15 }]],
  ['sepal.wide', 0.55, 'n', 0.05, 2, 'A sepal\'s width as a share of its length.', ['wildRose', 1, G]],
  ['sepal.open', 1.85, 'n', 0, 3, 'How far the open flower\'s sepals fold back (radians from its axis).', ['wildRose', 1, G]],
  ['sepal.shut', 0.14, 'n', 0, 1.5, 'How close a bud\'s sepals are wrapped (radians from its axis).', ['wildRose', 0.8, { quality: 'gaming', bloom: 0.1 }]],
  ['sepal.turn', 0.3, 'n', 0, 6.3, 'Where round the flower the first sepal sits (radians).', ['wildRose', 1, G]],
  ['bracts', 0, 'i', 0, 3, 'Rings of pointed green bracts behind a disc flower (a daisy, a sunflower).', ['daisy', 3, G]],
  ['bract.len', null, 'n', 0.05, 1.5, 'A bract\'s length, as a share of the radius (from the middle\'s size).', ['daisy', 0.9, G]],
  ['bract.wide', 0.62, 'n', 0.05, 2, 'A bract\'s width as a share of its length.', ['daisy', 1.2, G]],
  ['bract.n', null, 'i', 3, 30, 'Bracts in a ring (half the petals, 7 to 10).', ['daisy', 16, G]],
  ['bract.spread', 0.25, 'n', 0, 1, 'How much further back each ring of bracts lies.', ['sunflower', 0.8, G]],
  ['cap', null, 'x', null, null, 'A green cap behind the flower where the seed will be, { r, len } as shares of the radius (a snowdrop, a rose).', ['daisy', { r: 0.4, len: 0.7 }, G]],
  ['spurs', null, 'x', null, null, 'Spurs sweeping back between the petals, { n, len, colours } (a columbine).', ['daisy', { n: 5, len: 1.3 }, G]],
  // the season
  ['bellPic', 'bell', 'p', BELLPICS, null, 'Where a bell or a trumpet is a picture (the lower tiers), which picture of it from the side: a bell, a long tube (a foxglove), a slim bell (a bluebell), a locket (a bleeding heart), a trumpet.', ['bluebell', 'locket', { quality: 'normal' }]],
  ['bellWide', 1, 'n', 0.3, 3, 'That picture\'s width, times this.', ['bluebell', 2, { quality: 'normal' }]],
  ['bellTop', 0, 'n', 0, 1.5, 'Where a hanging bell is a picture, a flat card across it as well, this wide for the bell, so it shows from above (0: none, the crossed pictures alone).', ['bluebell', 1, { quality: 'normal' }]],          // (FLORA FLOWERS 2)
  ['sideCard', false, 'b', null, null, 'Where the head is a picture (the lower tiers), draw it from the side only, its own petal picture on crossed cards, not a face from above (a tulip\'s closed goblet).', ['tulip', true, { quality: 'potato' }, { sideCard: false }]],
  ['keepAll', false, 'b', null, null, 'Every head is kept at every tier (else fewer heads, each a little bigger, at the lower tiers): a plant whose heads are its leaves, as a flytrap\'s.', ['apple', true, { quality: 'potato' }]],
  ['thinTo', 0.3, 'n', 0.05, 1, 'The share of heads still drawn at the lowest detail (the rest left out, the kept ones a little bigger): low for a spire of many small bells, as a foxglove\'s, so its cheapest tier costs no more than a lupine\'s.', ['foxglove', 0.6, { quality: 'potato' }]],          // (FLORA FLOWERS 2)
  ['openFirst', false, 'b', null, null, 'At the lowest detail, where a closed bud is not drawn, a spike keeps only open heads, as many as it would keep in all, set evenly up it (a foxglove\'s spire).', ['foxglove', false, { triangles: 60 }]],          // (FLORA FLOWERS 2 FIX)
  ['always', false, 'b', null, null, 'The head stays open all season: no bud, no fading, no seed head (a trap that is a leaf, not a flower).', ['daisy', true, { quality: 'gaming', bloom: 1.7 }]],
  ['stageVary', null, 'n', 0, 1, 'How far each head\'s season differs from the plant\'s (0.3: some half open).', ['daisy', 0, G]],
  ['bud.width', 1, 'n', 0.3, 3, 'A bud\'s width, times this.', ['daisy', 2, { quality: 'normal', bloom: 0.15 }]],
  ['bud.len', 1, 'n', 0.3, 3, 'A bud\'s length, times this.', ['daisy', 2, { quality: 'normal', bloom: 0.15 }]],
  ['bud.sides', null, 'i', 3, 10, 'How many sides a bud or a seed head has (where the head is a picture 4, a diamond, or 6; a modelled capsule 5; more is rounder).', ['daisy', 8, { quality: 'normal', bloom: 0.15 }]],
  ['bud.green', 1, 'n', 0, 2, 'How green a modelled bud is (1: its foot two thirds green, its tip half; 1.6: all green, as a poppy\'s).', ['daisy', 1.6, { quality: 'gaming', bloom: 0.15 }]],
  ['fade.brown', 0.85, 'n', 0, 1, 'How brown the petals go as they fade.', ['daisy', 0.2, { quality: 'potato', bloom: 1.3 }]],
  ['fade.shrink', 0.8, 'n', 0.2, 1, 'How small a fading head shrinks to.', ['daisy', 0.4, { quality: 'gaming', bloom: 1.5 }]],
  ['fade.drop', 2, 'n', 0, 6, 'How fast the petals fall as it fades.', ['daisy', 5, { quality: 'gaming', bloom: 1.3 }]],
  ['fade.cards', false, 'b', null, null, 'A head drawn as cards shrinks as it fades too (a lilac\'s spent cones wither; a hydrangea\'s papery heads stay their size).', ['hydrangea', true, { quality: 'normal', bloom: 1.9 }]],
  ['seed', null, 'x', null, null, 'What the flower leaves when it is over, { kind: disc | clock | hip | capsule | pod (a lotus\'s flat-topped cone) | dry | pods | fluff, a, b (its colours), r, len, nod, w, h } (else from its shape).', ['wildRose', { kind: 'capsule', a: '#203040', b: '#406080', r: 0.3, len: 0.8 }, { quality: 'gaming', bloom: 1.9 }]],
  // its shading
  ['shade.heart', 0.42, 'n', 0, 1, 'The light at a petal\'s foot, deep in the head (1 at its tip).', ['daisy', 1, G]],
  ['shade.foot', 0.48, 'n', 0, 1, 'The light at the foot of a head drawn as crossed cards.', ['lupine', 1, G]],
  ['shade.mouth', 0.62, 'n', 0, 1, 'The light at the open mouth of a hanging bell drawn as cards.', ['bluebell', 1, { quality: 'normal' }]],
  ['shade.through', 0.3, 'n', 0, 1, 'How much light shines through the petals from behind, against a leaf.', ['daisy', 1, G]],
  ['glow.petals', 0, 'n', 0, 1, 'How much the petals glow of themselves, seen at night.', ['daisy', 1, G]],
  ['glow.centre', 0, 'n', 0, 1, 'How much the middle glows (disc, stamens, filaments, pistil).', ['daisy', 1, G]],
  ['glow.fruit', 0, 'n', 0, 1, 'How much the seed heads, pods and fruit glow.', ['daisy', 1, { quality: 'gaming', bloom: 1.9 }]],
  ['glow.green', 0, 'n', 0, 1, 'How much the sepals, bracts and buds glow.', ['daisy', 1, G]],
  ['jitter', null, 'x', null, null, 'How uneven the petals are, { len: [shortest, longest], prof (bend, radians), turn (spacing, share of a gap) } ([0.92, 1.06], 0.07, 0.12).', ['daisy', { len: [0.6, 1.4], prof: 0.3, turn: 0.4 }, G]],
  // how the stem carries the heads
  ['carry.how', 'single', 'p', ['single', 'spike', 'cluster', 'spray', 'ball'], null, 'One head, a spike up the stem, a flat cluster, a spray along a twig, or a ball.', ['daisy', 'cluster', G]],
  ['carry.n', null, 'i', 1, 60, 'How many heads a stem carries (1; else 12).', ['apple', 9, G]],
  ['carry.len', 0.4, 'n', 0.05, 0.95, 'How much of the stem a spike or spray covers.', ['bluebell', 0.8, G]],
  ['carry.radius', null, 'n', 0.005, 0.5, 'A cluster\'s or ball\'s radius, in metres (from the heads\' size and number).', ['apple', 0.08, G]],
  ['carry.nod', 0.25, 'n', 0, 3, 'How far a head hangs over (radians: 0 facing up, 1.57 sideways, 3 straight down).', ['daisy', 1.4, G]],
  ['carry.budNod', 0, 'n', 0, 4, 'How far a head hangs down while it is a bud, standing up as it opens (a poppy 2.5).', ['daisy', 2, { quality: 'gaming', bloom: 0.15 }]],
  ['carry.flat', 0.35, 'n', 0, 1, 'How flat a cluster is.', ['apple', 1, G]],
  ['carry.toward', null, 'n', 0, 6.3, 'The compass bearing nodding heads turn to (else each its own way, at random).', ['daisy', 1, G]],
  ['carry.buds', 0, 'n', 0, 1, 'The share of heads still in tight bud when the plant is in flower.', ['daisy', 0.8, G]],
  ['carry.out', null, 'n', 0, 2, 'How far a spike\'s or spray\'s heads face out from the stem (spike 1.1, spray 0.9).', ['moonbell', 1.6, G]],          // (FLORA FLOWERS 2: the bluebell's heads now hang from one side, set by `carry.side`, so the moonbell tests this)
  ['carry.per', 2, 'i', 1, 8, 'A spray\'s heads come out from this many sides of its twig in turn (2: left and right). (A spike\'s go round its stem by the golden angle.)', ['cherry', 3, G]],
  ['carry.side', 0, 'n', 0, 6.3, 'A spike\'s or spray\'s heads all on one side of their stem, within this arc (radians; 0: all round). The side is the way the stem leans or arches, and the heads nod that way (a foxglove\'s, a bluebell\'s).', ['bluebell', 3, G]],
  ['carry.taper', 0.55, 'n', 0.1, 1.5, 'The size of a spike\'s top heads, as a share of its bottom ones.', ['bluebell', 1.2, G]],
  ['carry.stand', null, 'n', 0, 2, 'How far a spike\'s or spray\'s heads stand off the stem, in head sizes (spike 0.25, spray 0.4).', ['bluebell', 1.2, G]],
  ['carry.sizes', [0.88, 1.1], 'x', null, null, 'The smallest and largest head, as shares of the size.', ['daisy', [0.5, 1.5], G]],
  ['carry.open', [0.35, -0.75], 'x', null, null, 'How far ahead in the season a spike\'s bottom head is, and behind its top one.', ['bluebell', [0, 0], G]],
  ['carry.arch', 0, 'n', 0, 1.6, 'A spike\'s heads on long stalks of their own that leave the stem at this slant (radians from it; 0: the usual short stalk straight out), arch over and run into the back of the head, which hangs (a lily\'s).', ['bluebell', 0.9, G]],          // (FLORA FLOWERS 2 FIX)
  ['carry.drop', 0, 'n', 0, 2, 'On arched stalks: how far below where its stalk leaves the stem a head hangs, in head sizes.', ['tigerLily', 0.9, G]],
  ['carry.face', 0.35, 'n', 0, 3.1, 'On arched stalks: how far from straight down a head faces, out from the stem (radians: 0 straight down, 1.57 level).', ['tigerLily', 1.3, G]],
  // heads drawn as crossed cards of a whole-head picture (small and busy heads)
  ['card', null, 'x', null, null, 'Draw the head as crossed cards of a picture of the whole head from the side, at every tier: { pic, n, w, h, foot, top, bulb, greenBud }.', ['daisy', { pic: 'ball', n: 3, w: 1, h: 1 }, G]],
  ['card.pic', null, 'p', HEADPICS, null, 'The whole-head picture: thistle, lupine, brush, bells, umbel, bell, ball, tuft, raceme, cattail, clock, thyrse (a lilac\'s cone), mophead (a hydrangea\'s dome), truss (a rhododendron\'s), heathSpike (heather).', ['lupine', 'brush', G]],
  ['card.n', 3, 'i', 1, 6, 'Number of cards crossed through the head.', ['lupine', 6, G]],
  ['card.w', 1, 'n', 0.1, 6, 'The cards\' width, in head sizes.', ['lupine', 2, G]],
  ['card.h', 1, 'n', 0.1, 15, 'The cards\' height, in head sizes.', ['lupine', 5, G]],
  ['card.foot', 0, 'n', 0, 1, 'How far the cards are sunk below the stem\'s end, as a share of their height.', ['lupine', 0.5, G]],
  ['cardBuds', false, 'b', null, null, 'A bud drawn as a small card of the head (off: a round green knob).', ['allium', true, { quality: 'gaming', bloom: 0.2 }]],
];
// a setting's value on a flower recipe as it stands (dotted names reach into the groups)
export const settingOf = (f, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), f);
// a recipe with one setting changed (a new object: the named flower itself is never changed)
export function withSetting(f, key, v) {
  const ks = key.split('.'); if (ks.length === 1) return { ...f, [key]: v };
  return { ...f, [ks[0]]: withSetting(f[ks[0]] && typeof f[ks[0]] === 'object' ? f[ks[0]] : {}, ks.slice(1).join('.'), v) };
}
// what a null default stands for, for this flower's shape (the Flower Maker's sliders start there)
export function shapeDefault(f, key) {
  const s = f.shape || 'ring', L = (SHAPES[s] || SHAPES.ring)({}), l = L[0];
  switch (key) {
    case 'deep': return s === 'bell' ? 1.1 : s === 'trumpet' ? 1.5 : 1.2;
    case 'petals': return l.n; case 'rings': return s === 'rose' || s === 'pompom' ? L.length : 1; case 'petal': return l.pic; case 'wide': return l.wide; case 'cup': return l.cup;
    case 'profile': return l.prof; case 'roll': return l.roll ?? 0; case 'top': return s === 'ring' ? 'bloom' : s === 'rose' ? 'roseTop' : s === 'pompom' ? 'pompomTop' : 'cupTop';
    case 'topDeep': return s === 'goblet' ? 0.5 : s === 'pompom' ? -0.3 : s === 'ring' ? 0.12 : 0.22;
    case 'centre.kind': return s === 'ring' ? 'disc' : s === 'cup' || s === 'goblet' ? 'stamens' : 'none';
    case 'stageVary': return 0.3; case 'carry.n': return (f.carry && f.carry.how || 'single') === 'single' ? 1 : 12;
    case 'carry.out': return (f.carry && f.carry.how) === 'spray' ? 0.9 : 1.1; case 'carry.stand': return (f.carry && f.carry.how) === 'spray' ? 0.4 : 0.25;
    case 'bract.n': return Math.min(10, Math.max(7, Math.round((f.petals ?? 13) * 0.5)));
    case 'bract.len': return ((f.centre && f.centre.size) ?? 0.3) * 0.72 + 0.1;
    default: return null;
  }
}
// the current head's shading (emitHead sets it from the flower; every part drawn for that head reads it)
let SH = SHADE;
// what each corner of a head is, for a tint and a glow (grow.js reads geo.tag and geo.glow in vert)
const partOf = (geo, f, part) => { const g = f.glow || GROUPS.glow; geo.tag = part; geo.glow = part === PART.green ? g.green : part === PART.centre ? g.centre : part === PART.fruit ? g.fruit : g.petals; if (geo.fxHead && part !== PART.green) geo.glow = Math.max(geo.glow, geo.fxHead); };          // (fxHead: a recipe's own glow on its heads, FLORA FANTASY 1)

// a head shape as layers of petals: how many, which picture, and the petal's profile (its angle from the flower's own
// axis along each length of it: 0 straight up the axis, 1.57 flat out, more: bent back)
const SHAPES = {
  ring: (f) => [{ n: f.petals ?? 21, rings: f.rings ?? 1, pic: f.petal || 'ray', prof: [1.42, 1.66], wide: f.wide ?? 0.36, cup: 0 }],
  cup: (f) => [{ n: f.petals ?? 5, rings: 1, pic: f.petal || 'round', prof: [0.75, 1.25], wide: f.wide ?? 1.1, cup: 0.32 }],
  // a rose: outer petals that open flat and curl back at the lip, each ring inside it more upright, smaller and tighter
  rose: (f) => { const L = [], k = f.rings ?? 6; for (let i = 0; i < k; i++) { const u = i / (k - 1); L.push({ n: Math.round(lerp(f.petals ?? 7, 3, u)), rings: 1, pic: f.petal || 'round', prof: i < 2 ? [lerp(0.9, 0.06, u), lerp(1.3, 0.2, u), lerp(1.85, 0.3, u)] : [lerp(0.9, 0.06, u), lerp(1.5, 0.25, u)], len: lerp(1, 0.5, u), wide: lerp(1.1, 0.85, u) * (f.wide == null ? 1 : f.wide / 1.1), cup: 0.4, turn: i * GOLD, roll: 0.14, plain: i >= 2 }); } return L; },
  // a pompom: rings of ruffled petals from flat at the rim to upright at the heart, so the head is a ball
  pompom: (f) => { const L = [], k = f.rings ?? 6; for (let i = 0; i < k; i++) { const u = i / (k - 1); L.push({ n: Math.round(lerp(f.petals ?? 12, 4, u)), rings: 1, pic: f.petal || 'ruffle', prof: [lerp(1.45, 0.18, u), lerp(1.78, 0.45, u)], len: lerp(1, 0.74, u), wide: f.wide ?? 0.8, cup: 0.3, turn: i * GOLD, roll: 0.4, plain: i >= 1 }); } return L; },
  // a goblet: broad spoon petals that go out, then up, then in (magnolia, tulip)
  goblet: (f) => [{ n: f.petals ?? 6, rings: 1, pic: f.petal || 'spoon', prof: [1.05, 0.4, 0.08], wide: f.wide ?? 0.85, cup: 0.5 }, { n: 3, rings: 1, pic: f.petal || 'spoon', prof: [0.7, 0.2, 0.02], len: 0.88, wide: f.wide == null ? 0.8 : f.wide * 0.94, cup: 0.5, turn: 0.52 }],
  bell: (f) => [{ n: f.petals ?? 5, rings: 1, pic: f.petal || 'point', prof: [0.6, 0.1, 0.8], wide: f.wide ?? 0.9, cup: 0, joined: true }],
  trumpet: (f) => [{ n: f.petals ?? 6, rings: 1, pic: f.petal || 'point', prof: [0.1, 0.32, 1.3], wide: f.wide ?? 0.9, cup: 0, joined: true }],
};
const DEFAULT = { shape: 'ring', size: 0.05, sepals: 5, bracts: 0, centre: { kind: 'disc', size: 0.3, high: 0.35 }, colours: { tip: '#f4f1e6', base: '#e9e4cf', streak: '#c9b46a', centre: '#b8881a', centre2: '#e8c63a', back: '#4f7a34', faded: '#6e5232' }, carry: { how: 'single', n: 1, nod: 0.25, sizes: [0.88, 1.1], open: [0.35, -0.75], taper: 0.55 } };
// A flower recipe with every setting filled in: its own over the defaults (FLOWER_SETTINGS lists them all), by name
// ('tulip') or as a recipe ({ ...FLOWERS.tulip, petals: 8, colours: { tip: '#e8c018' } }). Calling it again on its own
// result gives the same flower.
export function flowerOf(x) {
  const f = typeof x === 'string' ? FLOWERS[x] : x; if (!f) throw new Error('Flower: no flower called "' + x + '"');
  const shape = f.shape || 'ring', centre = { ...DEFAULT.centre, ...(shape === 'ring' ? {} : { kind: 'stamens', size: 0.3 }), ...(shape === 'bell' || shape === 'trumpet' || shape === 'rose' || shape === 'pompom' ? { kind: 'none' } : {}), ...(f.centre || {}) };
  const groups = Object.fromEntries(Object.entries(GROUPS).map(([k, d]) => [k, { ...d, ...(f[k] || {}) }]));
  return { ...DEFAULT, ...f, shape, centre, ...groups, colours: { ...DEFAULT.colours, ...(f.colours || {}) }, carry: { ...DEFAULT.carry, ...(f.carry || {}) }, name: f.name || (typeof x === 'string' ? x : 'flower') };
}

// one petal: a strip from the flower's middle outward, bent by its profile; a broad one is cupped across (three corners
// to a row). `o`: { r0, L, hw, prof, cup, joined, n, rect, cols, phase, roll (the petal turned about its own length) }
function petal(geo, c, D, S, U, a, o) {
  const dir = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))), m = o.prof.length, across = o.cup > 0.1 && o.fine ? [-1, 0, 1] : [-1, 1], rows = [];
  let tan = cross(D, dir); if (o.roll) tan = norm(add(mul(tan, Math.cos(o.roll)), mul(D, Math.sin(o.roll))));
  let p = mad(c, dir, o.r0);
  for (let j = 0; j <= m; j++) {
    const th = o.prof[Math.min(m - 1, j)], thPrev = o.prof[Math.max(0, j - 1)], tm = (th + thPrev) / 2, in0 = add(mul(D, Math.sin(tm)), mul(dir, -Math.cos(tm))), tw = o.twist ? add(mul(tan, Math.cos(o.twist)), mul(in0, Math.sin(o.twist))) : tan, inN = o.twist ? add(mul(in0, Math.cos(o.twist)), mul(tan, -Math.sin(o.twist))) : in0;          // (the petal's inner face looks this way)          // (twist: across and the inner face turned together about the petal's own length: FLORA JUNGLE FIX)
    if (j > 0) p = add(p, mul(add(mul(dir, Math.sin(thPrev)), mul(D, Math.cos(thPrev))), o.L / m));
    const rad = Math.hypot(...[0, 1, 2].map((q) => p[q] - c[q] - D[q] * ((p[0] - c[0]) * D[0] + (p[1] - c[1]) * D[1] + (p[2] - c[2]) * D[2]))), hw = o.joined ? Math.max(o.hw * 0.35, Math.PI * rad / o.n * 1.12) : o.hw, n = norm(add(add(mul(inN, 0.7), mul(D, 0.5)), mul(dir, 0.15))), row = [];
    for (const k of across) { const q = add(mad(p, tw, k * hw), mul(inN, Math.abs(k) * o.cup * hw * Math.sin(Math.PI * (0.15 + 0.7 * j / m)))); row.push(geo.vert(q, n, lerp(o.rect[0], o.rect[2], k * 0.5 + 0.5), lerp(o.rect[3], o.rect[1], j / m), o.cols[0], o.cols[1], o.cols[2], SH.heart + (1 - SH.heart) * Math.pow(j / m, 0.8), 1, 0, 0.12 + 0.2 * j / m, o.phase, 0, 4)); }
    rows.push(row);
  }
  for (let j = 0; j < m; j++) for (let k = 0; k + 1 < across.length; k++) { const q0 = rows[j][k], q1 = rows[j][k + 1], q2 = rows[j + 1][k + 1], q3 = rows[j + 1][k]; geo.tri(q0, q1, q2); geo.tri(q0, q2, q3); }
}
// A HEAD AS CROSSED CARDS (as a grass tuft is crossed cards): n cards through the head's own axis, each carrying the
// painted picture of the whole head from the side; two triangles a card. Lit as a round body: each edge's normal leans
// out its own way. `down`: the picture hangs from p (a bell) instead of standing on it.
function crossed(geo, p, D, S, U, wide, tall, rect, cols, phase, n, turn, down) {
  for (let i = 0; i < n; i++) {
    const a = turn + i * Math.PI / n, r = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))), ids = [];
    if (n === 1) { geo.card = mad(p, D, tall * 0.5); geo.face = cross(r, D); }          // (a lone card swings to face the viewer when it would be seen edge-on)
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) ids.push(geo.vert(add(mad(p, r, x * wide * 0.5), mul(D, y * tall)), norm(add(mul(r, x * 0.8), mul(D, down ? -0.5 : 0.6))), lerp(rect[0], rect[2], x * 0.5 + 0.5), lerp(rect[down ? 1 : 3], rect[down ? 3 : 1], y), cols[0], cols[1], cols[2], down ? lerp(1, SH.mouth, y) : SH.foot + (1 - SH.foot) * Math.pow(y, 0.75), 1, 0, 0.1 + 0.15 * y, phase, 0, 4));
    geo.tri(ids[0], ids[1], ids[2]); geo.tri(ids[0], ids[2], ids[3]); geo.card = null;
  }
}
// a picture of the head from above on one card that faces the way the flower faces (a shallow cone when there are the
// triangles for it, so it still has a shape from the side); it swings to the viewer when seen edge-on
function facing(geo, c, D, S, U, half, rect, cols, phase, cone, swing = 1) {
  const ids = []; geo.card = c; geo.face = mul(D, swing);          // (a short face: the shader swings it only a little towards the viewer)
  const ao = cone ? 1 : (SH.heart + 1) / 2 + 0.04;          // (flat, with no middle corner to darken: the shade of a modelled head's petals on the whole, so it is not brighter than the head it stands for: FLORA LOD)
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ids.push(geo.vert(add(add(mad(c, S, x * half), mul(U, y * half)), mul(D, cone)), norm(add(D, mul(add(mul(S, x), mul(U, y)), 0.3))), lerp(rect[0], rect[2], x * 0.5 + 0.5), lerp(rect[1], rect[3], y * 0.5 + 0.5), cols[0], cols[1], cols[2], ao, 1, 0, 0.1, phase, 0, 4));
  if (!cone) { geo.tri(ids[0], ids[1], ids[2]); geo.tri(ids[0], ids[2], ids[3]); }
  else { const mid = geo.vert(c, D, (rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2, cols[0], cols[1], cols[2], SH.heart + 0.1, 1, 0, 0.05, phase, 0, 4); for (let i = 0; i < 4; i++) geo.tri(ids[i], ids[(i + 1) % 4], mid); }
  geo.card = null;
}

// THE SEASON OF A HEAD (FLORA GROW), stage 0 bud .. 1 open .. 2 over, with no step anywhere in it:
//   0 .. 0.6    a bud: a closed knob, green with the petals' colour showing at its tip, more as it swells
//   0.1 .. 0.62 opening: the open head grows out of the bud and takes its full colour (the knob is gone by 0.6)
//   1.05 .. 1.7 fading: the petals brown and drop, the head shrinks (from 1.3)
//   1.5 .. 2    over: what the flower leaves, its SEED HEAD (seedOf): a dark domed disc (daisies, sunflowers, which nod as
//               they ripen), a capsule or a hip (cups, bells, roses: red hips), a pale fluff (thistles), a spike of pods
//               (lupine), dry brown heads (yarrow) - never a bare stalk where a flower was
export const OPENS = [0.12, 0.8], RIPENS = [1.5, 1.92];          // (a plant in full flower, its heads 0.7 to 1.3, is exactly as it was before FLORA GROW)
const opening = (st) => smooth(clamp((st - OPENS[0]) / (OPENS[1] - OPENS[0]), 0, 1)), ripening = (st) => smooth(clamp((st - RIPENS[0]) / (RIPENS[1] - RIPENS[0]), 0, 1));
// a flower's seed head: { kind, a, b (its colours: shade and light), r, len (shares of the flower's radius), nod (how far it
// hangs when ripe, radians), w, h (a card head's width and height when ripe, as shares) }. A flower's own `seed` overrides.
export function seedOf(f) {
  let o;
  if (f.card && f.card.bulb) o = { kind: 'fluff', a: '#b8b0a2', b: '#f4f0e6' };
  else if (f.card && f.carry && f.carry.how === 'spike') o = { kind: 'pods', a: '#4a4a2a', b: '#8a8256', w: 0.6, h: 0.92 };
  else if (f.card) o = { kind: 'dry', a: '#4e3c26', b: '#8a7450', w: 0.9, h: 0.9 };
  else if (f.shape === 'ring') o = { kind: 'disc', a: '#24180c', b: '#5a4026', r: Math.max(0.42, (f.centre && f.centre.size) || 0.35), nod: f.size > 0.2 ? 0.9 : 0 };
  else if (f.shape === 'rose' || f.name === 'wildRose' || /rose/i.test(f.label || '')) o = { kind: 'hip', a: '#7a1006', b: '#d8301a', r: 0.46, len: 0.85 };          // (a hip as long as the flower was wide: seen from across the garden)
  else o = { kind: 'capsule', a: '#3e4a24', b: '#8a8450', r: 0.26, len: 0.75 };
  return { ...o, ...(f.seed || {}) };
}
// a small solid along D from p (a bud, a capsule, a hip, a seed disc's back): a ring of `sides` round, closed at both ends;
// cols: [foot, ring, tip], each three vertex colours; mid: where the ring is, as a share of the length
function knob(geo, p, D, S, U, r, length, cols, uvPt, phase, sides = 5, mid = 0.45, flat = 0, foot = true) {          // (foot false: a cone from the ring, half the triangles, for the low tiers)
  const V = (q, n, c, ao) => geo.vert(q, n, uvPt[0], uvPt[1], c[0], c[1], c[2], ao, 1, 0, 0.05, phase, 0, 4);
  const a0 = V(p, mul(D, -1), cols[0], 0.72), a1 = V(mad(p, D, length * (1 - flat)), D, cols[2], 1), ring = [];
  for (let i = 0; i < sides; i++) { const a = i / sides * TAU + phase * 6, o = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))); ring.push(V(add(mad(p, o, r), mul(D, length * mid)), norm(add(o, mul(D, 0.2))), cols[1], 0.9)); }
  for (let i = 0; i < sides; i++) { if (foot) geo.tri(a0, ring[(i + 1) % sides], ring[i]); geo.tri(a1, ring[i], ring[(i + 1) % sides]); }
}
// a round seed head: a cupped back, its widest ring a little forward, a low rounded face (cols: back, rim, face)
function dome(geo, p, D, S, U, r, L, cols, uvPt, phase, sides, low = false) {          // (low: two rings, for the low tiers)
  const V = (q, n, c, ao) => geo.vert(q, n, uvPt[0], uvPt[1], c[0], c[1], c[2], ao, 1, 0, 0.05, phase, 0, 4), rows = low ? [[0.05, 1, 1], [0.55, 0.72, 2]] : [[-0.3, 0.55, 0], [0.12, 1, 1], [0.6, 0.72, 2]], R = [], last = rows.length - 1;
  const back = V(mad(p, D, -L * 0.45), mul(D, -1), cols[0], 0.7), face = V(mad(p, D, L * 0.85), D, cols[2], 1);
  for (const [z, k, c] of rows) { const ring = []; for (let i = 0; i < sides; i++) { const a = i / sides * TAU + phase * 6, o = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))); ring.push(V(add(mad(p, o, r * k), mul(D, L * z)), norm(add(o, mul(D, z))), cols[c], 0.85 + 0.1 * c)); } R.push(ring); }
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; geo.tri(back, R[0][j], R[0][i]); for (let q = 0; q < last; q++) { geo.tri(R[q][i], R[q][j], R[q + 1][i]); geo.tri(R[q][j], R[q + 1][j], R[q + 1][i]); } geo.tri(face, R[last][i], R[last][j]); }
}
// the green of a flower's sepals and buds: its own `sepal` colour, else its petal backs' if those are green, else a leaf green
const greenish = (h) => { const n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return g > r + 12 && g > b + 12; };
export const sepalOf = (C) => C.sepal || (C.back && greenish(C.back) ? C.back : '#4e7030');
// the bud of a flower drawn as pictures: a knob of green sepals, its tip the petals' colour, swelling until it opens
function budKnob(geo, f, h, D, S, U, st, cols, uv, phase, sides = 5) {
  const C = f.colours, k = clamp(st / 0.6, 0, 1), rad = h.size / 2, show = lerp(0.3, 0.85, k), rect = picRect(uv, 'sepal'), pt = [(rect[0] + rect[2]) / 2, lerp(rect[3], rect[1], 0.45)];
  const button = f.shape === 'ring' || f.shape === 'pompom', bk = 1 - smooth(clamp((st - 0.38) / 0.22, 0, 1)), r = rad * lerp(0.26, 0.38, k) * (button ? 1.15 : 1) * lerp(0.6, 1, bk) * f.bud.width;          // (a daisy's or a marigold's bud is a round button; a bell's or a cup's a closed drop)
  const len = (button ? r * 1.5 : rad * lerp(0.75, 1.05, k) * (f.shape === 'bell' || f.shape === 'trumpet' ? 1.25 : 1)) * lerp(0.3, 1, bk) * f.bud.len;          // (as it opens the knob sinks back into the head's foot)
  const green = sepalOf(C), tipC = C.tip, baseC = C.base || C.tip;
  knob(geo, mad(h.p, D, -len * 0.05), D, S, U, r, len, [cols(green, green, green), cols(mixHex(green, baseC, show * 0.5), mixHex(green, tipC, show * 0.6), green), cols(mixHex(green, baseC, show), mixHex(green, tipC, show), green)], pt, phase, sides, button ? 0.5 : sides < 5 ? 0.3 : 0.42, button ? 0.12 : 0, sides >= 5);
}
// what is left when a flower is over: drawn from `ripe` 0 (none) to 1 (all of it)
function seedForm(geo, f, h, D, S, U, ripe, cols, uv, phase, sd, sides = 5, foot = true) {
  const rad = h.size / 2, rect = picRect(uv, 'sepal'), pt = [(rect[0] + rect[2]) / 2, lerp(rect[3], rect[1], 0.45)], A = sd.a, B = sd.b, g = lerp(0.55, 1, ripe);
  if (sd.kind === 'disc') {          // a domed seed disc, its back a cup of dry bracts
    const low = sides < 5, rc = rad * sd.r * lerp(1, 1.12, ripe) * g, k = low ? 5 : Math.max(sides, h.size > 0.15 ? 8 : 6);          // (a round dome on a cupped back of dry bracts, from every side: never a flat brown shard: FLORA GROW)
    dome(geo, h.p, D, S, U, rc, rc * 0.8, [cols(mixHex(A, '#4a5a2a', 0.55), mixHex(B, '#6a7040', 0.55), A), cols(mixHex(A, B, 0.5), B, A), cols(A, mixHex(A, B, 0.6), A)], pt, phase, k, low);
  } else if (sd.kind === 'clock') {          // a dandelion clock: a ball of seed parachutes on fine threads, crossed cards of its picture, on top of its stalk (FLORA NEW 1)
    const r = rad * (sd.r ?? 1) * lerp(0.5, 1, ripe), n = sides < 5 ? 2 : 3;
    crossed(geo, mad(h.p, D, -r * 0.25), D, S, U, r * 2.2, r * 2.2, headRect(uv, 'clock'), cols(A, B, A), phase, n, phase * 3.1, false);
  } else if (sd.kind === 'hip' || sd.kind === 'capsule') {          // a plump hip or a capsule, standing on the head's foot
    const r = rad * sd.r * g, L = rad * sd.len * g * 2;
    knob(geo, mad(h.p, D, -L * 0.2), D, S, U, r, L, [cols(mixHex(A, '#3e5a24', 0.5), mixHex(B, '#6a8a3a', 0.5), A), cols(A, B, A), cols(mixHex(A, '#2a1a10', 0.4), A, A)], pt, phase, sides, sides < 5 ? 0.3 : 0.5, 0, sides >= 5);
  } else if (sd.kind === 'pod') {          // a lotus's pod: a cone from its stalk out to a wide flat top, the top paler (FLORA JUNGLE)
    const r = rad * sd.r * g, L = rad * sd.len * g * 2;
    knob(geo, mad(h.p, D, -L * 0.15), D, S, U, r, L, [cols(mixHex(A, '#3e5a24', 0.4), A, A), cols(A, B, A), cols(B, mixHex(B, '#f0e8b0', 0.3), B)], pt, phase, Math.max(6, sides + 2), 0.9, 0.1, true);
  }
}

// One head. `T.tones(leafLike, shift)` gives the three vertex colours the plant's own material draws with.
// h: { p (where the stalk ends), d (the way the flower faces), size, stage (0 bud .. 1 open .. 2 over), key, long (a
// whole spike's length, when the head is a spike drawn as cards) }
// the way a head faces once its season has turned it: a ripening head nods (a sunflower's), a bud hangs on a hooked stalk
// until it opens (a poppy's). The grower bends the stem's end to this same way, so the stem meets the head's back
// (FLORA JOINS); `h.dFinal` marks a head already turned.
export function headDir(f, h) {
  let D = norm(h.d); if (h.dFinal) return D;
  const st = f.always ? 1 : h.stage ?? 1, sd = seedOf(f), ripe = ripening(st);
  if (sd.nod && ripe > 0) D = norm(add(D, [0, -sd.nod * ripe, 0]));          // (a ripening head nods, as a sunflower's does)
  if (f.carry.budNod && st < 0.6) D = norm(add(D, [0, -f.carry.budNod * (1 - smooth(clamp((st - 0.38) / 0.22, 0, 1))), 0]));          // (a bud that hangs on a hooked stalk until it opens, as a poppy's: FLORA MAKER)
  return D;
}
export function emitHead(geo, T, f, h, d, uv) {
  SH = f.shade || SHADE; partOf(geo, f, PART.petals); geo.through = SH.through;
  try { headParts(geo, T, f, h, d, uv); } finally { SH = SHADE; geo.tag = 0; geo.glow = 0; geo.through = null; }
}
function headParts(geo, T, f, h, d, uv) {
  d = Math.min(1, d * (0.78 + 0.44 * ((h.key % 97) / 97)));          // (each head a little ahead of or behind the others, so a plant's flowers do not all change form at one step of the dial)
  const R = rnd(h.key), st = f.always ? 1 : h.stage ?? 1, C = f.colours, phase = R(), sd = seedOf(f), ripe = ripening(st), op = opening(st);          // (always: a head that stays open all season, as a trap: FLORA MAKER)
  let D = headDir(f, h);
  const size = h.size * (f.card && !f.fade.cards ? 1 : lerp(1, f.fade.shrink, smooth(clamp((st - 1.3) / 0.4, 0, 1)))), rad = size / 2;          // (a fading head shrinks as its petals fall; a head drawn as cards too when its `fade.cards` says so: a lilac's spent cones wither, a hydrangea's stay: FLORA SHRUBS)
  let S = side(D), U = cross(D, S);
  if (f.fixed) { const up = mad([0, 1, 0], D, -D[1]); if (Math.hypot(...up) > 0.05) { U = norm(up); S = cross(U, D); } }          // (a flower with a top and a bottom, as a violet: its own "up" is the world's)
  const fade = clamp((st - 1.1) / 0.5, 0, 1), brown = C.faded, tip = mixHex(C.tip, brown, fade * f.fade.brown), base = mixHex(C.base, brown, fade * f.fade.brown),          // (fading: browner by the fading stage, not only at the end: FLORA GROW)
       bud = st < 0.4, budK = 1 - smooth(clamp((st - 0.38) / 0.22, 0, 1));          // (budK: how much of a bud it still is: 1 to 0.38, as before FLORA GROW, then 0 by 0.6 with no step)
  const vary = f.vary ?? 0.5, shift = [R.range(-1, 1) * vary, R.range(-1, 1) * vary];          // (no two heads on a plant quite one colour: each a little deeper or paler)
  const cols = (a, b, c3) => T.tones({ a, b, c: c3, mute: 0 }, shift); let petalCols = cols(base, tip, C.streak); const backCols = cols(mixHex(C.back, '#20301a', 0.35), C.back, C.back), cenCols = cols(C.centre, C.centre2, C.centre2);
  if (f.card) {          // cards at every tier: the standard for small and busy heads
    // (a bud swells into the head: no step at 0.4; over, the head dries to its seed form: pods, dry heads, a fluff)
    const k = f.card, n = d < 0.1 ? 1 : d < 0.4 ? Math.min(2, k.n ?? 3) : (k.n ?? 3), grow = lerp(1, 0.62, budK) * lerp(1, sd.w ?? 1, ripe), tall = (h.long ?? size * (k.h ?? 1)) * (h.long ? 1 : lerp(1, 0.62, budK)) * lerp(1, sd.h ?? 1, ripe), wide = size * (k.w ?? 1) * grow * (h.long ? clamp(h.long / (size * (k.h ?? 4)), 0.6, 1.25) : 1);
    const gb = k.greenBud !== false ? budK : 0, G = sepalOf(C), rp = (c) => mixHex(c, c === tip ? sd.b : sd.a, ripe), sideCols = cols(rp(mixHex(base, G, gb * 0.75)), rp(mixHex(tip, G, gb * 0.65)), C.back), foot = mad(h.p, D, -tall * (k.foot ?? 0));
    if (k.bulb) {          // a head in two parts at sizes of their own: a spiny ball (`bulb`: w, h in flower sizes) and the tuft standing out of its neck; a bud is the ball alone
      const b = k.bulb, bw = size * b.w * lerp(1, 0.78, budK), bh = size * b.h * lerp(1, 0.82, budK), bf = mad(h.p, D, -bh * 0.06);
      crossed(geo, bf, D, S, U, bw, bh, headRect(uv, b.pic || 'bulb'), cols(base, tip, C.back), phase, Math.min(n, b.n ?? 3), phase * 3.1 + 0.5, false);
      const over = clamp((st - 1.05) / 0.25, 0, 1) * (1 - ripe), ow = (1 - 0.45 * over) * lerp(1, 1.35, ripe) * lerp(1, 0.25, budK), oc = (c) => mixHex(mixHex(c, b.over || '#5e4a48', over * 0.8), c === tip ? sd.b : sd.a, ripe);          // (b.over: the colour a tuft dulls to as it goes over)          // (a head going over: its tuft shrinks and dulls to purple-brown, not a small pink card low in the leaves; then it opens into its pale fluff of seeds)
      if (budK < 0.98) crossed(geo, mad(bf, D, bh * (b.neck ?? 0.78)), D, S, U, wide * ow, tall * ow, headRect(uv, k.pic), cols(oc(base), oc(tip), C.back), phase, n, phase * 3.1, false);
      return;
    }
    if (!(f.carry && f.carry.how === 'spike') && !f.cardBuds && d >= 0.1 && (budK > 0.3 || (sd.kind === 'dry' && ripe > 0.55))) {          // (a bud is a round green knob, not a small green card; what is left when it is over, a dry domed button, not a brown card: FLORA GROW)
      const hs = { ...h, size: size * (k.w ?? 1) * 0.85 }, sides6 = f.bud.sides ?? (d < 0.4 ? 5 : 6);
      if (budK > 0.3) { partOf(geo, f, PART.green); budKnob(geo, { ...f, shape: 'ring' }, hs, D, S, U, st, cols, uv, phase, sides6); }
      else { partOf(geo, f, PART.fruit); seedForm(geo, f, hs, D, S, U, ripe, cols, uv, phase, { kind: 'disc', a: sd.a, b: sd.b, r: 0.5 }, sides6, true); }
      return;
    }
    if (ripe > 0.5) partOf(geo, f, PART.fruit);          // (a head gone to seed is fruit, for a tint and a glow)
    crossed(geo, foot, D, S, U, wide, tall, headRect(uv, k.pic), sideCols, phase, n, phase * 3.1, false);
    if (k.top && d >= 0.1 && budK < 0.7) {          // a flat-topped head: its plate of packed florets across the top, a low dome
      const r = wide * (k.top.w ?? 1.0) * 0.5 * lerp(1, 0.5, budK), c = mad(foot, D, tall * (k.top.at ?? 0.82)), rect = HEADS3[k.top.pic] ? headRect(uv, k.top.pic) : uv[k.top.pic || 'corymb'], cu = (rect[0] + rect[2]) / 2, cv = (rect[1] + rect[3]) / 2, ru = (rect[2] - rect[0]) / 2, rv = (rect[3] - rect[1]) / 2, tc = cols(rp(mixHex(base, G, gb * 0.6)), rp(mixHex(tip, G, gb * 0.5)), C.centre2), m = d < 0.4 ? 4 : 6, ring = [];
      const top = geo.vert(mad(c, D, r * (k.top.dome ?? 0.22)), D, cu, cv, tc[0], tc[1], tc[2], 1, 1, 0, 0.1, phase, 0, 4);
      for (let i = 0; i < m; i++) { const a = i / m * TAU + phase, o = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))); ring.push(geo.vert(mad(c, o, r * 1.12), norm(add(D, mul(o, 0.6))), cu + Math.cos(a) * ru * 0.98, cv + Math.sin(a) * rv * 0.98, tc[0], tc[1], tc[2], 0.9, 1, 0, 0.15, phase, 0, 4)); }
      for (let i = 0; i < m; i++) geo.tri(top, ring[i], ring[(i + 1) % m]);
    }
    return;
  }
  if (d < (f.modelFrom ?? MODELLED_FROM) || f.modelled === false) {          // a painted picture of the whole head on a card or two (`modelled: false`: at every tier, where the cards look better than petals would)
    const disc = sd.kind === 'disc' && f.shape === 'ring', show = disc ? op * (1 - smooth(clamp((ripe - 0.2) / 0.5, 0, 1))) : op * (1 - Math.min(1, ripe * 1.4));          // (how much of the open head is there: none in a tight bud or when it is over, its petals gone from the seed head)
    const sides = f.bud.sides ?? (d < 0.4 ? 4 : 6);          // (a bud or a seed head drawn with pictures: four or six sides; a flower's `bud.sides` its own)
    if (budK > 0.3 && d >= 0.1) { partOf(geo, f, PART.green); budKnob(geo, f, { ...h, size }, D, S, U, st, (a, b, c3) => cols(a, b, c3), uv, phase, sides); }
    if (ripe > 0 && d >= 0.1) { partOf(geo, f, PART.fruit); seedForm(geo, f, { ...h, size }, D, S, U, ripe, (a, b, c3) => cols(a, b, c3), uv, phase, sd, sides, !disc); }
    partOf(geo, f, PART.petals);
    if (show < 0.12) return;          // (and the picture only once it shows: a head is never paid for twice for long)
    if (f.hang) {          // (hang: a hanging head whose petals curl right back into a ball, a tiger lily's: crossed pictures of it from the side, its stalk's end a share `up` down them, and across them a flat picture of the ball from above: FLORA FLOWERS 2 FIX)
      const k = f.hang, sh = lerp(0.6, 1, show), tall = size * (k.h ?? 1.3) * sh, gk = (1 - op) * 0.6, G = sepalOf(C), tc = cols(mixHex(f.topBase || base, G, gk), mixHex(tip, G, gk), f.topThird || C.centre2);
      crossed(geo, mad(h.p, D, -tall * (k.up ?? 0.3)), D, S, U, size * (k.w ?? 1.1) * sh, tall, headRect(uv, k.side), tc, phase, d < 0.1 ? 1 : 2, phase * 3.1, true);
      if (d >= 0.1) facing(geo, mad(h.p, D, size * (k.at ?? 0.04)), mul(D, -1), S, U, size * (k.top ?? 0.42) * sh, headRect(uv, f.top || 'turkTop'), tc, phase, 0, 0.3);
      return;
    }
    if (f.sideCard) { crossed(geo, h.p, D, S, U, size * 0.8 * lerp(0.6, 1, show), size * (f.deep ?? 1.2) * 0.8 * lerp(0.6, 1, show), picRect(uv, f.petal || 'spoon'), petalCols, phase, d < 0.1 ? 1 : 2, phase * 3.1, false); return; }          // (sideCard: the head from the side alone, its own petal picture crossed, no face from above: a tulip's goblet)
    if (f.shape === 'bell' || f.shape === 'trumpet') { const tall = size * (f.deep ?? 1.2) * 1.25 * lerp(0.6, 1, show); crossed(geo, mad(h.p, D, -tall * 0.14), D, S, U, tall * 0.8 * lerp(0.5, 1, show) * (f.bellWide ?? 1), tall, headRect(uv, f.bellPic || 'bell'), cols(base, tip, C.back), phase, d < 0.1 ? 1 : 2, phase * 3.1, true);
      if (f.bellTop && d >= 0.1) facing(geo, mad(h.p, D, tall * 0.3), mul(D, -1), S, U, tall * 0.4 * f.bellTop * lerp(0.5, 1, show) * (f.bellWide ?? 1), picRect(uv, 'round'), cols(tip, tip, C.back), phase, 0, 0.3);          // (bellTop: the hanging bell's shoulders from above, a flat card across it, so a spire of bells is not lines seen from overhead: FLORA FLOWERS 2)
      return; }
    const ring = f.shape === 'ring', pic = f.top || (ring ? 'bloom' : f.shape === 'rose' ? 'roseTop' : f.shape === 'pompom' ? 'pompomTop' : 'cupTop'), rect = pic === 'bloom' ? uv.bloom : pic === 'head' ? uv.head : HEADS2[pic] ? headRect(uv, pic) : picRect(uv, pic);
    const gk = (1 - op) * 0.6, G = sepalOf(C), dry = disc ? ripe : 0, tc = pic === 'bloom' || pic === 'head' ? cols(mixHex(C.centre, sd.a, dry), mixHex(st > 1.6 ? brown : C.centre2, sd.b, dry), mixHex(mixHex(tip, G, gk), '#6a5434', dry)) : cols(mixHex(f.topBase || base, G, gk), mixHex(tip, G, gk), f.topThird || C.centre2);          // (topThird: the picture's third colour, where it is not the middle's: the columbine's white cup)          // (a ring flower going over: its middle darkens to seed, its petals shrivel brown)          // (opening: the colour comes as it opens)
    const half = size * (f.shape === 'cup' ? 0.46 : 0.54) * (f.topScale ?? 1) * lerp(0.35, 1, show) * lerp(1, 0.62, dry) * lerp(1, 0.72, fade), deep = f.topDeep ?? (f.shape === 'goblet' ? 0.5 : f.shape === 'pompom' ? -0.3 : ring ? 0.12 : 0.22);          // (topDeep: how deep its picture is bowed, a water lily's cup: FLORA NEW 1)
    // (a cup's picture is a little smaller than its size: the modelled cup holds its petals up, so it shows less of itself than a flat face would: FLORA LOD)
    const body = d >= 0.4 && f.shape === 'rose' && show > 0.5;
    if (pic === 'bloom' || pic === 'head') partOf(geo, f, PART.petalsC);          // (these pictures carry the petals in the third colour, the middle in the first two)          // (a rose's face sits on top of its body of petals from the side, so the side cards never cut across the face)
    facing(geo, mad(h.p, D, size * (body ? 0.5 : deep < 0 ? 0.18 : 0.05)), D, S, U, half, rect, tc, phase, d >= 0.16 ? size * deep : 0, ring || f.shape === 'cup' ? (f.faceSwing ?? FACE_SWING) : 1);
    partOf(geo, f, PART.petals);          // (a flat or open head swings only a little; a goblet, a ball or a rose is round from every side, so its picture turns to the viewer)
    if (d >= 0.4 && f.shape === 'pompom' && show > 0.5) { crossed(geo, mad(h.p, D, -size * 0.12), D, S, U, size * 1.04 * show, size * 0.78 * show, picRect(uv, 'pompomTop'), tc, phase, 2, phase * 3.1, false); return; }          // (a pompom's body from the side is its own ruffled ball, not a fan of one petal)
    if (d >= 0.4 && show > 0.5 && (f.shape === 'goblet' || f.shape === 'pompom' || f.shape === 'rose')) crossed(geo, h.p, D, S, U, size * (f.shape === 'goblet' ? 0.8 : 1) * show, size * (f.shape === 'goblet' ? 0.9 : 0.5) * show, picRect(uv, f.shape === 'goblet' ? 'spoon' : f.shape === 'rose' ? 'round' : 'ruffle'), petalCols, phase, 2, phase * 3.1, false);          // (a tall or a ball head keeps a body from the side)
    return;
  }
  if (sd.kind === 'disc' && ripe > 0.55) { partOf(geo, f, PART.fruit); seedForm(geo, f, { ...h, size }, D, S, U, ripe, cols, uv, phase, sd, 8, true); return; }          // (a ring flower gone over, close to: its seed head, the petals fallen: FLORA GROW)
  if (budK > 0 && !f.card) { const G = sepalOf(C), gk = f.bud.green; petalCols = cols(mixHex(base, G, Math.min(1, 0.65 * budK * gk)), mixHex(tip, G, Math.min(1, 0.55 * budK * gk)), mixHex(C.streak || tip, G, budK)); }          // (a modelled bud is a small green-tinged knob, never a full-coloured closed cup)
  const fine = true, open = smooth(clamp((st - 0.15) / 0.85, 0, 1)), cs = f.centre.kind === 'none' ? 0.1 : f.centre.size, r0 = rad * cs * 0.8, c = mad(h.p, D, size * (f.shape === 'ring' ? 0.12 : 0.04));
  const layers = (f.layers || (SHAPES[f.shape] || SHAPES.ring)(f)).map((l, i) => ({ ...l, f, ...(f.cup != null ? { cup: f.cup } : {}), ...(f.roll != null ? { roll: f.roll } : {}), ...(f.profile && i === 0 ? { prof: f.profile } : {}), ...(f.petalLen !== 1 && f.petalLen != null ? { len: (l.len ?? 1) * f.petalLen } : {}) }));          // (the settings cup, roll, profile and petalLen over the shape's own)
  for (const e of f.extra || []) for (const l of (e.layers || (SHAPES[e.shape] || SHAPES.cup)(e))) layers.push({ ...l, f: { ...f, ...e }, own: e });
  const J = f.jitter;
  if (st < 1.75) for (const l of layers) {
    partOf(geo, f, l.own && l.own.colours ? PART.centre : PART.petals);          // (an inner cup of its own colours keeps them under a tint)
    const own = l.own, lc = own && own.colours ? cols(mixHex(own.colours.base || own.colours.tip, brown, fade * 0.65), mixHex(own.colours.tip, brown, fade * 0.65), own.colours.streak || C.streak) : petalCols, sizeK = own && own.size ? own.size / f.size : 1;
    for (let ring = 0; ring < (l.rings || 1); ring++) {
      const n0 = l.at ? l.at.length : l.n, n = l.at ? n0 : Math.max(Math.min(n0, 3), Math.round(n0 * lerp(0.5, 1, clamp((d - MODELLED_FROM) / (1 - MODELLED_FROM) * 2, 0, 1)))), grow = Math.pow(n0 / n, 0.8);
      const full = l.prof.map((t) => lerp(0.1, clamp(t - ring * 0.2, 0.02, l.most ?? 3), open) + clamp(st - 1.05, 0, 1) * 0.7);          // (the petals fold back as they always did; only their colour fades sooner)
      const deep = (l.f.deep ?? (l.f.shape === 'bell' ? 1.1 : l.f.shape === 'trumpet' ? 1.5 : 0)) * size * sizeK, endS = Math.max(0.5, Math.sin(Math.min(1.57, Math.max(...full))));
      const L = (deep || (rad * sizeK - r0) / endS) * (l.len ?? 1) * (1 - 0.15 * ring) * lerp(0.5, 1, open), hw = L * (l.wide ?? 0.5) * 0.5 * grow, rect = picRect(uv, l.pic), cl = l.lift ? mad(c, D, l.lift * rad * sizeK) : c;
      for (let i = 0; i < n; i++) { if (st > 1.35 && R() < (st - 1.35) * f.fade.drop) continue; const a = l.at ? l.at[i] : (l.turn || 0) + (f.fixed ? 0 : h.key % 7) + (i + ring * 0.5 + R.range(-J.turn, J.turn)) / n * TAU;
        const jl = R.range(J.len[0], J.len[1]), pf = full.map((t) => t + R.range(-J.prof, J.prof)), simple = d < (f.simpleBelow ?? 0);          // (simpleBelow: under that detail each petal one flat piece, its bends averaged: a bird of paradise's head, modelled at every tier: FLORA JUNGLE FIX)
        petal(geo, cl, D, S, U, a, { r0: l.joined ? Math.max(r0, hw * 0.3) : r0 * (l.r0 ?? 1) * (1 - 0.25 * ring), L: L * jl, hw: hw * (l.wides ? l.wides[i] : 1), prof: simple ? [pf.reduce((x, y) => x + y, 0) / pf.length] : pf, cup: l.cup, joined: l.joined, n, rect, cols: lc, phase, fine: fine && n <= 14 && !l.plain && !simple, roll: l.roll ? R.range(-1, 1) * l.roll : 0, twist: l.twist || 0 }); }          // (twist: the petal turned that far about its own length, so its face is seen from the side: a crane's crest, FLORA JUNGLE FIX)
    }
  }
  partOf(geo, f, PART.centre);
  if (f.centre.kind === 'disc') {          // the middle of a ring flower: a dome, darker when the flower is over
    const k = 8, rc = rad * cs, hr = uv.head, cu = (hr[0] + hr[2]) / 2, cv = (hr[1] + hr[3]) / 2, ru = (hr[2] - hr[0]) * 0.18, rv = (hr[3] - hr[1]) * 0.18, cc = st > 1.3 ? cols(mixHex(C.centre, '#2a1c10', 0.6), mixHex(C.centre2, '#4a3520', 0.6), C.centre) : cenCols;
    const top = geo.vert(mad(c, D, rc * (f.centre.high ?? 0.35)), D, cu, cv, cc[0], cc[1], cc[2], 1, 1, 0, 0.05, phase, 0, 4), mid = [], ring = [];
    for (let i = 0; i < k; i++) { const a = i / k * TAU, o = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))); mid.push(geo.vert(add(mad(c, o, rc * 0.62), mul(D, rc * (f.centre.high ?? 0.35) * 0.72)), norm(add(D, mul(o, 0.45))), cu + Math.cos(a) * ru * 0.62, cv + Math.sin(a) * rv * 0.62, cc[0], cc[1], cc[2], 0.9, 1, 0, 0.05, phase, 0, 4)); ring.push(geo.vert(mad(c, o, rc), norm(add(mul(D, 0.5), o)), cu + Math.cos(a) * ru, cv + Math.sin(a) * rv, cc[0], cc[1], cc[2], 0.62, 1, 0, 0.05, phase, 0, 4)); }
    for (let i = 0; i < k; i++) { const j = (i + 1) % k; geo.tri(top, mid[i], mid[j]); geo.tri(mid[i], ring[i], ring[j]); geo.tri(mid[i], ring[j], mid[j]); }
  } else if (f.centre.kind === 'stamens' && st > 0.5 && st < 1.7) {          // a tuft of stamens: a card across the flower's mouth, and one standing in it
    const w = rad * cs, r = picRect(uv, 'stamens'), quad = (o, a1, a2, n) => { const ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => geo.vert(add(mad(o, a1, x * w), mul(a2, y * w)), n, lerp(r[0], r[2], x * 0.5 + 0.5), lerp(r[1], r[3], y * 0.5 + 0.5), cenCols[0], cenCols[1], cenCols[2], 1, 1, 0, 0.1, phase, 0, 4)); geo.tri(ids[0], ids[1], ids[2]); geo.tri(ids[0], ids[2], ids[3]); };
    quad(mad(c, D, size * (f.centre.lift ?? 0.1)), S, U, D); if (f.centre.flat !== true) quad(mad(c, D, w * 0.8), S, D, U);
  }
  const fil = f.filaments;
  if (fil.n > 0 && st > 0.5 && st < 1.7 && d >= Math.min(0.78, lerp(f.modelFrom ?? MODELLED_FROM, 1, 0.25))) {          // FILAMENTS (FLORA MAKER): the stamens one by one, a thread from round the middle leaning out with an anther on its tip (a step of the dial after the petals are modelled, so it has one between; every head has them at the top tier, where d is 0.78 or more)
    const fc0 = C.filament || C.centre, ac0 = C.anther || C.centre2, fc = cols(fc0, fc0, fc0), ac = cols(ac0, ac0, ac0), rect = picRect(uv, 'sepal'), pt = [(rect[0] + rect[2]) / 2, lerp(rect[3], rect[1], 0.45)];
    const Lf = rad * fil.len * lerp(0.5, 1, open), wf = rad * fil.width * 0.5, r0f = rad * cs * fil.spread * 0.5;
    for (let i = 0; i < fil.n; i++) {
      const a = (h.key % 5) + (i + 0.5) / fil.n * TAU, o = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))), lean = fil.lean * (0.85 + 0.3 * ((i * 7 + h.key) % 5) / 4), dir = norm(add(mul(D, Math.cos(lean)), mul(o, Math.sin(lean)))), tw = norm(cross(dir, o));
      const foot = mad(c, o, r0f), pts = [foot, mad(mad(foot, dir, Lf * 0.5), D, Lf * 0.06), mad(mad(foot, dir, Lf), D, Lf * 0.04)], rows = pts.map((q, j) => [-1, 1].map((x) => geo.vert(mad(q, tw, x * wf * (1 - 0.3 * j / 2)), norm(add(o, mul(D, 0.4))), pt[0], pt[1], fc[0], fc[1], fc[2], lerp(0.7, 1, j / 2), 1, 0, 0.1, phase, 0, 4)));
      for (let j = 0; j < 2; j++) { geo.tri(rows[j][0], rows[j][1], rows[j + 1][1]); geo.tri(rows[j][0], rows[j + 1][1], rows[j + 1][0]); }
      if (fil.anther > 0) { const ts = side(dir); knob(geo, mad(pts[2], dir, -rad * fil.anther * 0.3), dir, ts, cross(dir, ts), rad * fil.anther * 0.5, rad * fil.anther, [ac, ac, ac], pt, phase, 3, 0.5, 0, false); }
    }
  }
  const pis = f.pistil;
  if (pis.len > 0 && st > 0.3 && st < 1.75) {          // THE PISTIL (FLORA MAKER): a column up the middle, its stigma's lobes spread on top
    const pc0 = C.pistil || '#b8c878', sc0 = C.stigma || C.centre2, pc = cols(pc0, pc0, pc0), scs = cols(sc0, sc0, sc0), rect = picRect(uv, 'sepal'), pt = [(rect[0] + rect[2]) / 2, lerp(rect[3], rect[1], 0.45)];
    const Lp = rad * pis.len * lerp(0.6, 1, open), wp = rad * pis.width * 0.5, top = mad(c, D, Lp), rings = [c, top].map((q, j) => [0, 1, 2, 3].map((i) => { const a = i / 4 * TAU + phase * 6, o = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))); return geo.vert(mad(q, o, wp * (1 - 0.2 * j)), o, pt[0], pt[1], pc[0], pc[1], pc[2], lerp(0.65, 1, j), 1, 0, 0.1, phase, 0, 4); }));
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; geo.tri(rings[0][i], rings[0][j], rings[1][j]); geo.tri(rings[0][i], rings[1][j], rings[1][i]); }
    if (pis.stigma > 0) { const Ls = rad * pis.stigma, rs = picRect(uv, 'round'); for (let i = 0; i < pis.lobes; i++) petal(geo, top, D, S, U, phase * 6 + i / pis.lobes * TAU, { r0: wp * 0.5, L: Ls, hw: Ls * 0.32, prof: [0.9, 1.45], cup: 0, n: pis.lobes, rect: rs, cols: scs, phase }); }
  }
  partOf(geo, f, PART.petals);
  if (f.spurs && st > 0.4) {          // spurs: thin tubes sweeping back from between the outer petals, each ending in a small knob (columbine)
    const n = f.spurs.n ?? 5, Ls = rad * (f.spurs.len ?? 1.3), sc = f.spurs.colours ? cols(f.spurs.colours.base, f.spurs.colours.tip, C.streak) : petalCols, rect = picRect(uv, 'sepal');
    for (let i = 0; i < n; i++) { const a = (h.key % 7) + (i + 0.5) / n * TAU, o = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))), t = cross(D, o), pts = [mad(c, o, rad * 0.2), add(mad(c, o, rad * 0.34), mul(D, -Ls * 0.55)), add(mad(c, o, rad * 0.2), mul(D, -Ls))], ws = [rad * 0.13 * (f.spurs.width ?? 1), rad * 0.07 * (f.spurs.width ?? 1), rad * 0.1 * (f.spurs.width ?? 1)], rows = pts.map((q, j) => [-1, 1].map((x) => geo.vert(mad(q, t, x * ws[j]), norm(add(o, mul(D, -0.3))), lerp(rect[0], rect[2], 0.5 + x * 0.3), lerp(rect[3], rect[1], 0.25 + j * 0.3), sc[0], sc[1], sc[2], 0.8, 1, 0, 0.1, phase, 0, 4)));
      for (let j = 0; j < 2; j++) { geo.tri(rows[j][0], rows[j][1], rows[j + 1][1]); geo.tri(rows[j][0], rows[j + 1][1], rows[j + 1][0]); } }
  }
  partOf(geo, f, PART.fruit);
  if (ripe > 0 && sd.kind !== 'disc' && !f.cap) seedForm(geo, f, { ...h, size }, D, S, U, ripe, cols, uv, phase, sd, f.bud.sides ?? 5);          // (over: its capsule or hip)
  partOf(geo, f, ripe > 0.5 ? PART.fruit : PART.green);
  if (f.cap) {          // a green cap behind the flower, where the seed will be (a snowdrop's, a rose's hip): a small solid of six faces
    const capCols = ripe > 0 ? cols(mixHex(mixHex(C.back, '#20301a', 0.35), sd.a, ripe), mixHex(C.back, sd.b, ripe), C.back) : backCols;          // (over: the cap swells into its capsule or hip)
    const cr = rad * (f.cap.r ?? 0.3) * lerp(1, 1.35, ripe), cl = rad * (f.cap.len ?? 0.6) * lerp(1, 1.2, ripe), rect = picRect(uv, 'sepal'), u0 = (rect[0] + rect[2]) / 2, v0 = lerp(rect[3], rect[1], 0.45), V = (q, n, ao) => geo.vert(q, n, u0, v0, capCols[0], capCols[1], capCols[2], ao, 1, 0, 0.05, phase, 0, 4);
    const a0 = V(mad(h.p, D, -cl), mul(D, -1), 0.7), a1 = V(mad(h.p, D, cl * 0.12), D, 1), ring = [0, 1, 2, 3, 4].map((i) => { const a = i / 5 * TAU + phase * 6, o = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))); return V(add(mad(h.p, o, cr), mul(D, -cl * 0.4)), o, 0.9); });          // (five round: a plump bulb, not a three-sided diamond)
    for (let i = 0; i < 5; i++) { geo.tri(a0, ring[(i + 1) % 5], ring[i]); geo.tri(a1, ring[i], ring[(i + 1) % 5]); }
  }
  partOf(geo, f, PART.green);
  {          // the back: sepals under the petals (wrapped round a bud), or a short tight ring of bracts behind a disc, tucked under the rays
    const back = (n, th, len, wide, turn) => { if (n < 3) return; const rect = picRect(uv, 'sepal'), L = rad * len; for (let i = 0; i < n; i++) petal(geo, mad(h.p, D, size * 0.01), D, S, U, turn + i / n * TAU, { r0: rad * 0.06, L, hw: L * wide * 0.5, prof: [th + 0.08], cup: 0, n, rect, cols: backCols, phase }); };
    const br = f.bract, sp = f.sepal;
    if (f.bracts) for (let b = 0; b < f.bracts; b++) back(br.n ?? Math.min(10, Math.max(7, Math.round((f.petals ?? 13) * 0.5))), lerp(0.5, 1.5 + b * br.spread, open), (br.len ?? cs * 0.72 + 0.1) - b * 0.08, br.wide, b * 0.4);
    else if (f.sepals) back(f.sepals, lerp(sp.shut, sp.open, open), st < 0.5 ? sp.budLen : sp.len, sp.wide, sp.turn);
  }
}

// The heads one stem end carries. end: { p, d (unit), at(t) and dirAt(t) along the stem (t 0..1), len (the stem's length),
// r (its radius at the end), key }. Returns [{ p, d, size, stage, key }]; `stage` is the bloom's (0 bud, 1 open, 2 over).
export function carry(f, end, stage, R) {
  const c = f.carry, how = c.how || 'single', n = Math.max(1, Math.round(c.n ?? (how === 'single' ? 1 : 12))), heads = [], D = norm(end.d), S = side(D), U = cross(D, S);
  const one = (p, d, k, s, st, from) => heads.push({ p, d: norm(d), size: f.size * (s ?? 1) * R.range(c.sizes[0], c.sizes[1]), stage: clamp((st ?? stage) + (f.stageVary == null ? R.range(-0.3, 0.3) : R.range(-f.stageVary, f.stageVary)), 0, 2), key: (end.key * 31 + k * 7919 + 13) >>> 0, from });          // (from: where on its stem this head's own little stalk starts, for a head that stands off the stem)
  const nodded = (d, nod, toward) => { const az = toward ?? c.toward ?? R.range(0, TAU),          // (toward: the compass bearing a nodding head turns to, as a sunflower's)
    o = [Math.cos(az), 0, Math.sin(az)]; return nod > 1.2 ? norm(add(mul(d, Math.cos(nod)), mul(add(o, [0, -1.2, 0]), Math.sin(nod)))) : norm(add(mul(d, Math.cos(nod)), mul(o, Math.sin(nod)))); };
  if (f.card && (how === 'spike')) {          // a whole spike as one head of crossed cards along the top of its stem
    if (c.beyond) { const long = c.beyond * R.range(0.9, 1.1);          // (beyond: the cards start at the stem's end and run on past it this far, in metres, so no stalk shows through the flowers: a water hyacinth's spike, a heliconia's chain: FLORA JUNGLE)
      heads.push({ p: end.p, d: D, size: f.size * R.range(0.9, 1.1), long, stage: clamp(stage + R.range(-0.2, 0.2), 0, 2), key: (end.key * 31 + 13) >>> 0 }); return heads; }
    const share = Math.min(0.95, c.len ?? 0.4), p0 = end.at(1 - share), top = mad(end.p, D, f.size * 0.3), long = Math.hypot(top[0] - p0[0], top[1] - p0[1], top[2] - p0[2]);
    heads.push({ p: p0, d: norm([top[0] - p0[0], top[1] - p0[1], top[2] - p0[2]]), size: f.size * R.range(0.9, 1.1), long, stage: clamp(stage + R.range(-0.2, 0.2), 0, 2), key: (end.key * 31 + 13) >>> 0 }); return heads;
  }
  if (how === 'single') one(end.p, nodded(D, c.nod ?? 0.25), 0, 1, c.buds && R() < c.buds ? 0.06 : undefined);
  else if (how === 'spike' || how === 'spray') {          // up a stem, opening from the bottom (a spike); or along a twig, facing out (a spray)
    const share = Math.min(0.95, c.len ?? 0.4), per = c.per ?? 2;          // (a spike's heads go round its stem by the golden angle; a spray's from `per` sides of its twig in turn)
    const one1 = c.side > 0, lean = Math.hypot(D[0], D[2]), sideAz = one1 ? (lean > 0.06 ? Math.atan2(D[2], D[0]) : R.range(0, TAU)) : 0;          // (one-sided: every head on the side the stem leans or arches to, nodding that way: FLORA FLOWERS 2)
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n, t = 1 - share + share * u, p = end.at(t), ad = end.dirAt(t), s = side(ad), b = cross(ad, s), az = how === 'spike' ? k * GOLD : (k % per) * Math.PI + R.range(-0.6, 0.6);
      let out = add(mul(s, Math.cos(az)), mul(b, Math.sin(az))), toward;
      if (one1) { toward = sideAz + (((k * 0.618034) % 1) - 0.5) * c.side; const w = nodded([0, 1, 0], c.nod ?? 0, toward), q = mad(w, ad, -(w[0] * ad[0] + w[1] * ad[1] + w[2] * ad[2])); if (Math.hypot(...q) > 0.05) out = norm(q); }          // (its own stalk leaves the stem toward where the head hangs, so the head is never folded back over it)
      const tilt = c.out ?? (how === 'spike' ? 1.1 : 0.9), d = nodded(one1 ? [0, 1, 0] : norm(add(mul(ad, Math.cos(tilt)), mul(out, Math.sin(tilt)))), c.nod ?? 0, toward);          // (one-sided, the nod is measured from straight up, so a head hangs down and a little out on its side, never back over its own stalk)
      if (c.arch) {          // (arch: a lily's heads on long stalks that leave the stem at a slant, `arch` radians from it, curve over and nod: the head set out, `drop` head sizes down, facing `face` radians out from straight down; its stalk is drawn as that arch, its foot leaving the stem along `lead`: FLORA FLOWERS 2 FIX)
        const at = mad(mad(p, out, (end.r || 0.004) + f.size * (c.stand ?? 0.25)), [0, -1, 0], f.size * (c.drop ?? 0)), fa = c.face ?? 0.35;
        one(at, add(mul(out, Math.sin(fa)), [0, -Math.cos(fa), 0]), k, how === 'spike' ? lerp(1, c.taper, u * u) : 1, how === 'spike' ? stage + lerp(c.open[0], c.open[1], u) : stage, p);
        heads[heads.length - 1].lead = norm(add(mul(ad, Math.cos(c.arch)), mul(out, Math.sin(c.arch)))); continue;
      }
      one(mad(p, out, (end.r || 0.004) + f.size * (c.stand ?? (how === 'spike' ? 0.25 : 0.4))), d, k, how === 'spike' ? lerp(1, c.taper, u * u) : 1, how === 'spike' ? stage + lerp(c.open[0], c.open[1], u) : stage, p);
    }
  } else if (how === 'cluster') {          // a flat or domed head of many small flowers, all looking up and out
    const rr = c.radius ?? f.size * Math.sqrt(n) * 0.55, flat = c.flat ?? 0.35;
    for (let k = 0; k < n; k++) { const q = Math.sqrt((k + 0.5) / n), az = k * GOLD, o = add(mul(S, Math.cos(az)), mul(U, Math.sin(az))); one(add(mad(end.p, o, rr * q), mul(D, rr * (flat * (1 - q * q) + 0.15))), add(D, mul(o, q * (1 - flat) * 1.2)), k, 1, c.buds && R() < c.buds ? 0.06 : undefined, end.p); }
  } else {          // a ball: flowers all over a globe on the stem's end
    const rr = c.radius ?? f.size * Math.sqrt(n) * 0.4, mid = mad(end.p, D, rr);
    for (let k = 0; k < n; k++) { const y = 1 - 2 * (k + 0.5) / n, q = Math.sqrt(1 - y * y), az = k * GOLD, o = norm(add(add(mul(S, Math.cos(az) * q), mul(U, Math.sin(az) * q)), mul(D, y))); one(mad(mid, o, rr), o, k, 1, undefined, end.p); }
  }
  return heads;
}

// the flower alone on a stalk with two leaves, as a plant recipe
export function asPlant(x, opts = {}) {
  const f = flowerOf(x), many = f.carry.how !== 'single', h = opts.height ?? Math.max(0.12, f.size * (many ? 9 : 5), (f.carry.radius || 0) * 7);
  return { id: 'flower-' + f.name, label: f.label || f.name, family: 'Flowers', height: h * 1.1, wood: { bark: 'fibre', a: '#4f7a34', b: '#8fb058' }, leaf: { a: '#2f5a22', b: '#6a9a3a', c: '#3d5a22' },
    axes: [{ tag: 'stalk', len: h, r0: Math.max(0.002, f.size * 0.035), r1: Math.max(0.0012, f.size * 0.018), flare: 1, roots: 0, segs: 5, sides: 5, plain: true, strength: 0.25, wander: 0.05, lean: [0.02, 0.12] }],
    foliage: [{ type: 'leaves', on: 'stalk', n: 4, t: [0.1, 0.55], cells: ['lance'], size: [h * 0.28, h * 0.4], aspect: 0.3, el: [0.5, 1.0], droop: 0.3 }],
    flowers: { flower: f, on: ['stalk'], share: 1 } };
}

// a flower for another world
export function randomFlower(seed) {
  const R = rnd(seed), pick = (a) => a[Math.floor(R() * a.length)], hue = () => { const h = R() * 360, s = 0.55 + R() * 0.4, l = 0.45 + R() * 0.3, k = (n) => { const q = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(q - 3, 9 - q, 1)); }; return unhex([k(0) * 255, k(8) * 255, k(4) * 255]); };
  const shape = pick(['ring', 'ring', 'cup', 'rose', 'bell', 'trumpet', 'pompom', 'goblet']), how = pick(['single', 'single', 'spike', 'cluster', 'spray', 'ball']), tip = hue(), base = R() < 0.5 ? mixHex(tip, '#ffffff', 0.5) : hue();
  return { name: 'other-world-' + seed, shape, size: lerp(0.03, 0.22, R() * R()) * (how === 'single' ? 1.6 : 1), petals: shape === 'ring' ? 8 + Math.floor(R() * 26) : 3 + Math.floor(R() * 6), rings: shape === 'ring' ? 1 + Math.floor(R() * 3) : undefined, petal: pick(['ray', 'round', 'notch', 'point']), wide: shape === 'ring' ? 0.15 + R() * 0.3 : undefined,
    centre: shape === 'ring' ? { kind: 'disc', size: 0.2 + R() * 0.3, high: R() * 1.2 } : undefined, sepals: 3 + Math.floor(R() * 4), bracts: shape === 'ring' && R() < 0.5 ? 2 : 0,
    colours: { tip, base, streak: hue(), centre: hue(), centre2: hue(), back: mixHex('#4f7a34', hue(), R() * 0.5) }, carry: { how, n: how === 'single' ? 1 : 6 + Math.floor(R() * 30), len: 0.25 + R() * 0.4, nod: shape === 'bell' ? 2.4 : R() * 1.2 } };
}

// THE NAMED FLOWERS. Sizes in metres; colours from the reference photographs' notes (reference/flora/<id>/NOTES.md, kept
// outside the repository), deepened: a petal in sunlight is its own colour, never a glare. `card`: the head is crossed
// cards at every tier ({ pic, n cards, w and h in flower sizes, top: a plate of florets across it }).
const UPa = Math.PI / 2;
export const FLOWERS = {
  daisy: { label: 'Oxeye daisy', shape: 'ring', size: 0.075, petals: 21, wide: 0.62, carry: { how: 'single', nod: 0.6 }, centre: { kind: 'disc', size: 0.42, high: 0.7 }, bracts: 1, colours: { tip: '#f4f4ee', base: '#d9d8c8', centre: '#c08a04', centre2: '#f2b814', back: '#4a7430' } },
  sunflower: { label: 'Sunflower', shape: 'ring', size: 0.44, petals: 26, rings: 2, petal: 'point', wide: 0.36, top: 'head', centre: { kind: 'disc', size: 0.5, high: 0.16 }, bracts: 2, colours: { tip: '#e6bc00', base: '#d09600', centre: '#2e1705', centre2: '#9a5a10', back: '#466e2a' }, carry: { how: 'single', nod: 1.25, toward: 0.97 } },
  balsamroot: { label: 'Arrowleaf balsamroot', shape: 'ring', size: 0.115, petals: 15, petal: 'point', wide: 0.52, centre: { kind: 'disc', size: 0.3, high: 0.6 }, bracts: 2, colours: { tip: '#dc9e00', base: '#bc7c00', centre: '#5a3a08', centre2: '#7a4a06', back: '#a3ad88' }, carry: { how: 'single', nod: 0.45 } },
  marigold: { label: 'Marigold', shape: 'pompom', size: 0.06, modelled: false, seed: { kind: 'capsule', a: '#4a3a20', b: '#8a6a3a', r: 0.32, len: 0.55 }, petals: 12, rings: 6, vary: 0.9, sepals: 5, cap: { r: 0.34, len: 0.5 }, colours: { tip: '#d86400', base: '#b43204', streak: '#962606', centre2: '#f6a81c', back: '#48702c' }, carry: { how: 'single', nod: 0.3 } },
  thistle: { label: 'Thistle (earlier)', shape: 'ring', size: 0.12, cardBuds: true, card: { pic: 'thistle', n: 3, w: 1.05, h: 1.9, foot: 0.06 }, colours: { tip: '#e268e0', base: '#a012a0', back: '#5f7f3a' }, carry: { how: 'single', nod: 0.12, buds: 0.3 } },
  // the thistle in four versions for the game's maker to choose from (FLORA 6): each a bigger spiny ball, fewer open heads,
  // a deeper pink, dark purple strands at the foot of the tuft and inside it; A to D in steps: the inside darker, fewer
  // heads open, the ball bigger. The tuft and the ball are separate cards, so the ball is any size.
  ...Object.fromEntries([['A', '#c43cba', '#7a1278', 0.7, 0.5], ['B', '#bc32b2', '#5e0c5e', 0.8, 0.55], ['C', '#b42aa8', '#4a0848', 0.92, 0.75], ['D', '#a82098', '#360534', 1.05, 0.8]].map(([v, tip, base, ball, buds]) =>
    ['thistle' + v, { label: 'Thistle ' + v, shape: 'ring', size: 0.11, vary: 0.35, card: { pic: 'tuft', n: 3, w: 1.0, h: 0.78, bulb: { pic: 'bulb', w: ball, h: ball * 1.02, neck: 0.8 } }, colours: { tip, base, back: '#687c5a' }, carry: { how: 'single', nod: 0.12, buds } }])),
  rose: { label: 'Garden rose', shape: 'rose', size: 0.115, modelled: false, vary: 0.8, petals: 7, rings: 6, sepals: 5, cap: { r: 0.3, len: 0.45 }, colours: { tip: '#c0182e', base: '#6a061c', streak: '#520414', centre2: '#e8c63a', back: '#3f6a2c' } },
  wildRose: { label: 'Wild rose', shape: 'cup', size: 0.065, vary: 0.95, petals: 5, petal: 'notch', layers: [{ n: 5, rings: 1, pic: 'notch', prof: [1.2, 1.5], wide: 1.22, cup: 0.18 }], centre: { kind: 'stamens', size: 0.44, flat: true }, colours: { tip: '#d646bc', base: '#eea6e2', streak: '#b0309a', centre: '#b88a12', centre2: '#f2c62c' } },
  cherry: { label: 'Cherry blossom', shape: 'cup', size: 0.045, petals: 5, petal: 'notch', layers: [{ n: 5, rings: 1, pic: 'notch', prof: [1.15, 1.45], wide: 1.08, cup: 0.2 }], centre: { kind: 'stamens', size: 0.5 }, colours: { tip: '#ffffff', base: '#f3ecee', streak: '#e6c4d0', centre: '#8a7a30', centre2: '#e2c060' }, carry: { how: 'spray', n: 5, len: 0.6 } },
  apple: { label: 'Apple blossom', shape: 'cup', size: 0.05, petals: 5, petal: 'round', layers: [{ n: 5, rings: 1, pic: 'round', prof: [0.85, 1.3], wide: 1.1, cup: 0.3 }], centre: { kind: 'stamens', size: 0.4 }, colours: { tip: '#fff8f8', base: '#f0b0c4', streak: '#c83a70', centre: '#a8963c', centre2: '#e0c84a' }, carry: { how: 'cluster', n: 5, flat: 0.5, buds: 0.3 } },
  magnolia: { label: 'Magnolia', shape: 'goblet', size: 0.27, petals: 6, centre: { kind: 'disc', size: 0.12, high: 1.8 }, sepals: 0, seed: { kind: 'capsule', a: '#5e1226', b: '#c8486a', r: 0.3, len: 0.9 }, colours: { tip: '#e8b6ca', base: '#a82a68', streak: '#a03068', centre: '#7e0325', centre2: '#d8b888', back: '#6a5a40', sepal: '#8a3a5c' }, carry: { how: 'single', nod: 0.12 } },          // (its buds pink goblets, its seed a knobbly red cone: FLORA GROW)
  marshMarigold: { label: 'Marsh marigold', shape: 'cup', size: 0.045, stageVary: 0.06, petals: 5, petal: 'round', layers: [{ n: 5, rings: 1, pic: 'round', prof: [1.32, 1.52], wide: 1.2, cup: 0.22 }], centre: { kind: 'stamens', size: 0.3, flat: true }, sepals: 0, colours: { tip: '#e8c000', base: '#d8a400', streak: '#b88a00', centre: '#9a6000', centre2: '#e0a000' }, carry: { how: 'single', nod: 0.35, buds: 0.1 } },
  // a violet has a top and a bottom: two petals up, two to the sides, and a broad lip below with dark lines to a pale throat
  violet: { label: 'Violet', shape: 'cup', size: 0.028, fixed: true, top: 'cupTop', layers: [{ at: [UPa - 0.5, UPa + 0.5], pic: 'round', prof: [1.25, 1.42], wide: 0.95, cup: 0.2 }, { at: [UPa - 1.75, UPa + 1.75], pic: 'round', prof: [1.4, 1.52], wide: 0.86, len: 0.95, cup: 0.2 }, { at: [-UPa], pic: 'lip', prof: [1.5, 1.6], wide: 1.12, len: 1.08, cup: 0.2 }], centre: { kind: 'none' }, sepals: 0, colours: { tip: '#4630b4', base: '#6c58d6', streak: '#f4efcf', centre2: '#e8c63a', back: '#4a7030' }, carry: { how: 'single', nod: 1.45 } },
  // a columbine: five coloured sepals spread flat, five white petals in a cup inside them, five spurs sweeping back.
  // Where it is a picture (Normal and Potato) the picture is its own, with the white cup (FLORA NEW 1: it had been the
  // plain five-petal picture all in the sepals' colour, so at Normal the white middle was lost)
  columbine: { label: 'Columbine', shape: 'cup', size: 0.075, petal: 'point', layers: [{ n: 5, rings: 1, pic: 'point', prof: [1.3, 1.55], wide: 1.0, cup: 0.18 }], extra: [{ size: 0.042, layers: [{ n: 5, rings: 1, pic: 'round', prof: [0.5, 0.3], wide: 1.0, cup: 0.35, turn: 0.63, r0: 0.6 }], colours: { tip: '#fbfbf2', base: '#e8ecd8', streak: '#c8ccb0' } }], spurs: { n: 5, len: 1.25 }, centre: { kind: 'stamens', size: 0.24, lift: 0.22 }, sepals: 0, top: 'columbineTop', topThird: '#f4f4ea', topBase: '#e2bc2c', topScale: 1.3, modelFrom: 0.4, colours: { tip: '#6a68cc', base: '#9494e0', streak: '#4a48b0', centre: '#d8a810', centre2: '#f6d040' }, carry: { how: 'single', nod: 0.85 } },
  lupine: { label: 'Lupine', shape: 'cup', size: 0.085, card: { pic: 'lupine', n: 3, w: 1.0, h: 3.4 }, colours: { tip: '#4a2cae', base: '#d4cef2', back: '#4c7a30' }, carry: { how: 'spike', len: 0.5 } },
  paintbrush: { label: 'Indian paintbrush', shape: 'cup', size: 0.06, card: { pic: 'brush', n: 3, w: 1.75, h: 1.6, greenBud: false }, colours: { tip: '#be2814', base: '#86200e', back: '#3c6022' }, carry: { how: 'spike', len: 0.2 } },
  yarrow: { label: 'Yarrow', shape: 'ring', size: 0.09, card: { pic: 'umbel', n: 2, w: 1, h: 0.62, foot: 0.75, top: { pic: 'corymb', w: 1.0, at: 0.8, dome: 0.2 } }, colours: { tip: '#f6f4ea', base: '#cfcab4', centre2: '#b89858', back: '#5a7a34' }, carry: { how: 'single', nod: 0.06 } },
  yucca: { label: 'Yucca', shape: 'bell', size: 0.3, card: { pic: 'raceme', n: 3, w: 1.5, h: 3.2 }, colours: { tip: '#f4eed2', base: '#d6cca4', back: '#64803e' }, carry: { how: 'spike', len: 0.62 } },          // (cream bells: FLORA NEW 1, the game's maker's photographs)
  // a snowdrop: a green cap, three long white petals hanging from it, a short green-marked cup inside
  snowdrop: { label: 'Snowdrop', shape: 'bell', size: 0.022, deep: 1.3, sepals: 0, cap: { r: 0.36, len: 0.55 }, layers: [{ n: 3, rings: 1, pic: 'tepal', prof: [0.5, 0.16, 0.22], wide: 0.46, cup: 0.5 }], extra: [{ size: 0.022, deep: 0.8, layers: [{ n: 3, rings: 1, pic: 'inner', prof: [0.22, 0.16], wide: 0.8, cup: 0.3, turn: 1.05 }] }], centre: { kind: 'none' }, colours: { tip: '#f2f6f4', base: '#b4c4c2', streak: '#3f8a20', back: '#447e30' }, carry: { how: 'single', nod: 2.75 } },
  bluebell: { label: 'Bluebell', shape: 'bell', modelFrom: 0.2, thinTo: 0.15, bellTop: 0.8, size: 0.016, deep: 1.6, petals: 6, wide: 0.9, profile: [0.3, 0.12, 0.9], bellPic: 'bellNarrow', bellWide: 0.85, centre: { kind: 'none' }, colours: { tip: '#4a48b8', base: '#6a68d0', streak: '#3a38a0', back: '#4a6a3a' }, seed: { kind: 'capsule', a: '#4a5a2a', b: '#8a9a5a', r: 0.35, len: 0.6 }, carry: { how: 'spike', n: 12, len: 0.45, out: 1.2, nod: 2.5, side: 1.2, taper: 0.7, stand: 0.55, open: [0.25, -0.3] }, fade: { drop: 4 } },          // (FLORA FLOWERS 2: the wood bluebell's slim violet-blue bells, all hanging from one side of a stalk that arches over at its tip)
  lily: { label: 'Lily', shape: 'trumpet', size: 0.12, deep: 1.1, petals: 6, colours: { tip: '#fbf8ec', base: '#e0d8a0', streak: '#c8b450' }, centre: { kind: 'stamens', size: 0.3 }, carry: { how: 'single', nod: 1.2 } },
  poppy: { label: 'Poppy', shape: 'cup', size: 0.08, petals: 4, petal: 'round', centre: { kind: 'disc', size: 0.2, high: 1.0 }, sepals: 0, colours: { tip: '#e02a12', base: '#2a1210', streak: '#b81c0c', centre: '#5a6a30', centre2: '#c8c060' } },
  // FLORA NEW 1 (each from its photographs, reference/flora-new1/<plant>/):
  // a cattail: the fat velvety brown female spike, a bare gap, the thin male spike above (cards at every tier); a green
  // sheathed spike in bud; over, it bursts into pale cottony fluff, wider and paler
  // FLORA GROUND (each from its photographs, reference/flora/<plant>/):
  // a pampas grass plume: a tall silky feather on a long bare stalk, creamy white, a little pink-tinged when new; in bud a
  // narrow pale sheath; over, it goes a duller buff and thinner, and stays all winter
  pampas: { label: 'Pampas grass', shape: 'cup', size: 0.065, cardBuds: true, card: { pic: 'plume', n: 3, w: 3.0, h: 14 }, seed: { kind: 'dry', a: '#a89a7a', b: '#d4c6a6', w: 1.15, h: 1.0 }, colours: { tip: '#ecdfc2', base: '#cdbd9a', back: '#a09068', sepal: '#8a9a62' }, carry: { how: 'single', nod: 0.12 } },
  // a blue fescue's seed panicle: a slim spike of small spikelets on a thin stalk, blue-green at first, soon tan
  fescue: { label: 'Blue fescue', shape: 'cup', size: 0.012, cardBuds: true, card: { pic: 'panicle', n: 2, w: 1.6, h: 7 }, seed: { kind: 'dry', a: '#a89060', b: '#d4c08e', w: 1.0, h: 1.0 }, colours: { tip: '#d0bc88', base: '#a8946a', back: '#8a8a62', sepal: '#8aa0a0' }, carry: { how: 'single', nod: 0.15 } },
  // a clover head: a round ball of tiny pea florets, white (pink-tinged at the foot) or a red clover's pinkish red; the
  // lowest florets turn down and brown as it ages
  clover: { label: 'White clover', shape: 'cup', size: 0.017, card: { pic: 'cloverHead', n: 2, w: 2.0, h: 2.0, foot: 0.25 }, colours: { tip: '#f6f4ec', base: '#e6dcc8', back: '#8a7a5a', faded: '#8a6a4a' }, carry: { how: 'single', nod: 0.05 } },
  cloverRed: { label: 'Red clover', shape: 'cup', size: 0.022, card: { pic: 'cloverHead', n: 2, w: 2.0, h: 2.1, foot: 0.25 }, colours: { tip: '#c25a92', base: '#963c72', back: '#6a5a3a', faded: '#7a4a3a' }, carry: { how: 'single', nod: 0.05 } },
  cattail: { label: 'Cattail', shape: 'cup', size: 0.03, cardBuds: true, card: { pic: 'cattail', n: 3, w: 2.9, h: 13 }, seed: { kind: 'dry', a: '#8a7656', b: '#cfc2a4', w: 2.1, h: 1.0 }, colours: { tip: '#6e4626', base: '#3a2212', back: '#a88e5a', sepal: '#5e7a36' }, carry: { how: 'single', nod: 0.02 } },
  // a dandelion: a flat-domed head of many yellow strap florets in rings, deeper in the middle, green bracts curled back
  // under it; over, the clock: a white ball of seed parachutes
  dandelion: { label: 'Dandelion', shape: 'ring', size: 0.042, petals: 22, rings: 2, petal: 'ray', wide: 0.36, centre: { kind: 'disc', size: 0.2, high: 0.55 }, bracts: 2, seed: { kind: 'clock', a: '#c4beae', b: '#faf8f2', r: 1.35 }, colours: { tip: '#f2c400', base: '#e09a00', centre: '#c88400', centre2: '#eaa800', back: '#4a7228' }, carry: { how: 'single', nod: 0.22 } },
  // wild strawberry: small white five-petal flowers with a yellow-green middle, a few to a stalk; over, the red berry, hanging
  wildStrawberry: { label: 'Wild strawberry', shape: 'cup', size: 0.019, petals: 5, petal: 'round', layers: [{ n: 5, rings: 1, pic: 'round', prof: [1.3, 1.52], wide: 1.05, cup: 0.15 }], centre: { kind: 'stamens', size: 0.44, flat: true }, sepals: 5, seed: { kind: 'hip', a: '#8a0c12', b: '#e2342a', r: 0.75, len: 1.0, nod: 2.7 }, colours: { tip: '#fbfbf4', base: '#eceedf', streak: '#d8dcc0', centre: '#b8a018', centre2: '#e8d040', back: '#4a7a30' }, carry: { how: 'cluster', n: 3, flat: 0.2, radius: 0.022, buds: 0.2 } },
  // hosta: pale lavender trumpets up a tall bare stalk, held out and nodding a little
  hosta: { label: 'Hosta', shape: 'trumpet', size: 0.032, deep: 1.4, petals: 6, centre: { kind: 'stamens', size: 0.3 }, card: { pic: 'raceme', n: 3, w: 3.2, h: 7.5 }, colours: { tip: '#c4b2e2', base: '#9682c6', streak: '#8a70b8', back: '#5a7a40' }, carry: { how: 'spike', n: 11, len: 0.38, out: 1.25, nod: 1.6 } },          // (FLORA NEW 1 critic: its trumpets hang out and down off one side of the stalk; at the card tiers a spike of bells)
  // snowberry (the sprig shrub): tiny pink bells in small bunches at the twig ends, then the white berries
  snowberry: { label: 'Snowberry', shape: 'bell', size: 0.007, deep: 1.1, petals: 5, colours: { tip: '#f6d2d6', base: '#e4a4b0', streak: '#c88090', centre2: '#e8d8a0', back: '#5a7a40' }, carry: { how: 'cluster', n: 4 } },
  // a water lily: many pointed white petals, the outer ones open and the inner ones standing up round a yellow middle of
  // stamens, four green sepals under it; facing up on the water. Over, it closes to a green pod (it sinks to ripen)
  waterLily: { label: 'Water lily', shape: 'cup', size: 0.16, topDeep: 0.5, top: 'bloom', petals: 18, petal: 'point', layers: [{ n: 9, rings: 1, pic: 'point', prof: [1.12, 1.4], wide: 0.42, cup: 0.45 }, { n: 9, rings: 1, pic: 'point', prof: [0.78, 1.02], len: 0.88, wide: 0.44, cup: 0.6, turn: 0.35 }, { n: 7, rings: 1, pic: 'point', prof: [0.42, 0.62], len: 0.68, wide: 0.46, cup: 0.75, turn: 0.7 }], centre: { kind: 'disc', size: 0.26, high: 0.5 }, sepals: 4, seed: { kind: 'capsule', a: '#33442a', b: '#66773a', r: 0.3, len: 0.42 }, colours: { tip: '#fbfaf4', base: '#ebe5d6', streak: '#ded2be', centre: '#d0960c', centre2: '#f0c02a', back: '#46582a' }, carry: { how: 'single', nod: 0 } },
  // aloe vera: narrow yellow tubes hanging down round the top of a tall bare stalk, the buds at the tip still green (FLORA NEW 1)
  aloe: { label: 'Aloe vera', shape: 'trumpet', size: 0.026, deep: 1.6, petals: 6, centre: { kind: 'none' }, card: { pic: 'raceme', n: 3, w: 2.8, h: 9 }, colours: { tip: '#f2d040', base: '#e08a20', streak: '#c86a18', back: '#5a7a3a' }, carry: { how: 'spike', n: 30, len: 0.32, out: 1.2, nod: 2.0 } },          // (FLORA NEW 1 critic: a dense spike of hanging tubes all round; at the card tiers a spike of them)
  allium: { label: 'Allium', shape: 'cup', size: 0.09, card: { pic: 'ball', n: 3, w: 1, h: 1.15, foot: 0.2 }, colours: { tip: '#9a4ec8', base: '#6a2a9a', back: '#5a7a34' }, carry: { how: 'single', nod: 0 } },
  // FLORA JUNGLE (each from its photographs, reference/flora/<id>/):
  // a lotus: a big cup of broad rounded pink petals, paler toward their feet, three rings each more upright, round a flat
  // yellow-green middle that is the young pod; a fat pointed pink bud; then the flat-topped pod of seeds. Held well up
  // over the water on its own stalk, never lying on it as a water lily's does
  lotus: { label: 'Lotus', shape: 'cup', size: 0.34, petals: 16, petal: 'spoon', layers: [{ n: 6, rings: 1, pic: 'spoon', prof: [1.0, 1.4], wide: 0.95, cup: 0.5 }, { n: 5, rings: 1, pic: 'spoon', prof: [0.7, 1.05], len: 0.94, wide: 0.95, cup: 0.55, turn: 0.5 }, { n: 4, rings: 1, pic: 'spoon', prof: [0.4, 0.65], len: 0.8, wide: 0.95, cup: 0.65, turn: 0.2 }], centre: { kind: 'disc', size: 0.34, high: 0.6 }, sepals: 0, topDeep: 0.45, modelFrom: 0.15, bud: { width: 1.7, len: 1.5, green: 0.3 }, seed: { kind: 'pod', a: '#4e6a2a', b: '#a6ac64', r: 0.8, len: 0.55 }, colours: { tip: '#d84482', base: '#f6d2e0', streak: '#c43a74', centre: '#c2b41c', centre2: '#ead64a', back: '#e07aa4', sepal: '#5a7a3a' }, carry: { how: 'single', nod: 0.05 } },
  lotusWhite: { label: 'Lotus (white)', shape: 'cup', size: 0.34, petals: 16, petal: 'spoon', layers: [{ n: 6, rings: 1, pic: 'spoon', prof: [1.0, 1.4], wide: 0.95, cup: 0.5 }, { n: 5, rings: 1, pic: 'spoon', prof: [0.7, 1.05], len: 0.94, wide: 0.95, cup: 0.55, turn: 0.5 }, { n: 4, rings: 1, pic: 'spoon', prof: [0.4, 0.65], len: 0.8, wide: 0.95, cup: 0.65, turn: 0.2 }], centre: { kind: 'disc', size: 0.34, high: 0.6 }, sepals: 0, topDeep: 0.45, modelFrom: 0.15, bud: { width: 1.7, len: 1.5, green: 0.4 }, seed: { kind: 'pod', a: '#4e6a2a', b: '#a6ac64', r: 0.8, len: 0.55 }, colours: { tip: '#fbf7f0', base: '#f0ecdc', streak: '#ecc8d4', centre: '#c2b41c', centre2: '#ead64a', back: '#eee2dc', sepal: '#5a7a3a' }, carry: { how: 'single', nod: 0.05 } },
  // a water hyacinth: a short dense spike of pale lilac flowers, the top petal of each with a purple blotch and a yellow
  // eye (crossed cards at every tier)
  waterHyacinth: { label: 'Water hyacinth', shape: 'cup', size: 0.05, card: { pic: 'hyaSpike', n: 2, w: 2.8, h: 2.6 }, colours: { tip: '#c8b6ea', base: '#8a70c8', back: '#f2c824', sepal: '#5a7a3a' }, carry: { how: 'spike', beyond: 0.16 } },
  // a heliconia (lobster claw): a chain of boat-shaped bracts on a zigzag stalk, red going yellow at the tip, edged green;
  // crossed cards at every tier. `heliconia` hangs, `heliconiaUp` stands (the stalk carries it either way)
  heliconia: { label: 'Heliconia', shape: 'cup', size: 0.2, card: { pic: 'lobster', n: 2, w: 3.0, h: 4.4, greenBud: false }, seed: { kind: 'dry', a: '#7a3a20', b: '#b06a3a', w: 0.9, h: 0.95 }, colours: { tip: '#f2d030', base: '#d42a22', back: '#3e7a3a', sepal: '#4e7a34' }, carry: { how: 'spike', beyond: 0.46 } },
  heliconiaUp: { label: 'Heliconia (upright)', shape: 'cup', size: 0.17, card: { pic: 'lobster', n: 2, w: 3.6, h: 4.4, greenBud: false }, seed: { kind: 'dry', a: '#7a3a20', b: '#b06a3a', w: 0.9, h: 0.95 }, colours: { tip: '#f4e05a', base: '#e8466a', back: '#3e7a3a', sepal: '#4e7a34' }, carry: { how: 'spike', beyond: 0.36 } },
  // a bromeliad's spike: a tall star of stiff pointed bracts, ring over ring, each ring more upright (a guzmania's); red,
  // or pink or orange on the one on a branch
  bromeliad: { label: 'Bromeliad', shape: 'cup', size: 0.17, layers: [{ n: 7, rings: 1, pic: 'point', prof: [0.95, 1.3], wide: 0.6, cup: 0.4 }, { n: 6, rings: 1, pic: 'point', prof: [0.6, 0.9], len: 0.85, wide: 0.6, cup: 0.45, turn: 0.5, lift: 0.15 }, { n: 5, rings: 1, pic: 'point', prof: [0.3, 0.5], len: 0.65, wide: 0.6, cup: 0.5, turn: 0.2, lift: 0.3 }], centre: { kind: 'none' }, sepals: 0, modelFrom: 0, always: true, colours: { tip: '#e4342e', base: '#c41e26', streak: '#f0d040', back: '#c42a2a', sepal: '#4a7a34' }, carry: { how: 'single', nod: 0 } },
  bromeliadPink: { label: 'Bromeliad (pink)', shape: 'cup', size: 0.13, layers: [{ n: 7, rings: 1, pic: 'point', prof: [0.95, 1.3], wide: 0.6, cup: 0.4 }, { n: 6, rings: 1, pic: 'point', prof: [0.6, 0.9], len: 0.85, wide: 0.6, cup: 0.45, turn: 0.5, lift: 0.15 }, { n: 5, rings: 1, pic: 'point', prof: [0.3, 0.5], len: 0.65, wide: 0.6, cup: 0.5, turn: 0.2, lift: 0.3 }], centre: { kind: 'none' }, sepals: 0, modelFrom: 0, always: true, colours: { tip: '#f070a8', base: '#e04c8c', streak: '#6a6ad0', back: '#e05a96', sepal: '#4a7a34' }, carry: { how: 'single', nod: 0 } },
  // a moth orchid: three pointed sepals and two broad round petals spread flat, and a small dark lip at the bottom; a row
  // of them along the arching end of the stem, facing out, the last few still buds
  orchid: { label: 'Orchid', shape: 'cup', size: 0.1, fixed: true, shade: { heart: 0.78, foot: 0.7, mouth: 0.8, through: 0.65 }, top: 'cupTop', layers: [{ at: [UPa], pic: 'point', prof: [1.45, 1.55], wide: 0.62, len: 0.92, cup: 0.12 }, { at: [UPa + 2.3, UPa - 2.3], pic: 'point', prof: [1.45, 1.55], wide: 0.6, len: 0.9, cup: 0.12 }, { at: [UPa + 1.05, UPa - 1.05], pic: 'round', prof: [1.42, 1.52], wide: 1.3, len: 0.95, cup: 0.08 }], extra: [{ size: 0.045, layers: [{ at: [-UPa], pic: 'lip', prof: [1.1, 1.45], wide: 0.9, len: 0.75, cup: 0.45 }], colours: { tip: '#b01e6a', base: '#e8c040', streak: '#7a0c44' } }], centre: { kind: 'none' }, sepals: 0, modelFrom: 0.15, keepAll: true, bud: { width: 1.2, len: 1.1, green: 0.5, sides: 6 }, colours: { tip: '#fbfaf6', base: '#f4eef2', streak: '#ead2e2', back: '#f2eaee', sepal: '#6a8a3a' }, carry: { how: 'spray', n: 9, len: 0.56, per: 2, out: 1.05, nod: 0.1, sizes: [0.85, 1.05] } },
  orchidPink: { label: 'Orchid (pink)', shape: 'cup', size: 0.09, fixed: true, shade: { heart: 0.78, foot: 0.7, mouth: 0.8, through: 0.65 }, top: 'cupTop', layers: [{ at: [UPa], pic: 'point', prof: [1.45, 1.55], wide: 0.62, len: 0.92, cup: 0.12 }, { at: [UPa + 2.3, UPa - 2.3], pic: 'point', prof: [1.45, 1.55], wide: 0.6, len: 0.9, cup: 0.12 }, { at: [UPa + 1.05, UPa - 1.05], pic: 'round', prof: [1.42, 1.52], wide: 1.3, len: 0.95, cup: 0.08 }], extra: [{ size: 0.04, layers: [{ at: [-UPa], pic: 'lip', prof: [1.1, 1.45], wide: 0.9, len: 0.75, cup: 0.45 }], colours: { tip: '#6a0a4a', base: '#c0306a', streak: '#4a0634' } }], centre: { kind: 'none' }, sepals: 0, modelFrom: 0.15, keepAll: true, bud: { width: 1.2, len: 1.1, green: 0.5, sides: 6 }, colours: { tip: '#d860a8', base: '#f0a6d0', streak: '#b03a86', back: '#e07ab8', sepal: '#6a8a3a' }, carry: { how: 'spray', n: 8, len: 0.56, per: 2, out: 1.05, nod: 0.1, sizes: [0.85, 1.05] } },
  // a bird of paradise: a crane's head side on: a pointed grey-green beak (the spathe), red at its foot, held out level,
  // as two long pointed cards crossed along it so it has a body from the side and from above; out of its back a crest of
  // orange blades fanned up and back, and one blue tongue forward between them; the blades turned (`twist`) so their faces
  // show from the side. Out all year. Modelled at every tier, each petal one flat piece far off (`simpleBelow`: FLORA JUNGLE FIX)
  birdOfParadise: { label: 'Bird of paradise', shape: 'cup', size: 0.38, fixed: true, always: true, modelFrom: 0, simpleBelow: 0.5, keepAll: true, vary: 0.25, jitter: { len: [0.94, 1.04], prof: 0.05, turn: 0 },
    layers: [{ at: [UPa - 0.12], pic: 'point', prof: [0.78, 0.9], wide: 0.26, len: 0.8, cup: 0.45, twist: 1.3 }, { at: [UPa + 0.1], pic: 'point', prof: [1.1, 1.2], wide: 0.28, len: 0.95, cup: 0.45, twist: 1.3 }, { at: [UPa - 0.04], pic: 'point', prof: [1.42, 1.56], wide: 0.26, len: 0.9, cup: 0.45, twist: 1.3 }, { at: [UPa + 0.14], pic: 'point', prof: [1.74, 1.9], wide: 0.22, len: 0.7, cup: 0.45, twist: 1.3 }],
    extra: [{ size: 0.38, layers: [{ at: [UPa + 0.02], pic: 'point', prof: [0.55, 0.66], wide: 0.16, len: 0.75, cup: 0.3, twist: 1.0 }], colours: { tip: '#3848c0', base: '#2a3698', streak: '#5868d8' } },
      { size: 0.38, layers: [{ at: [-UPa - 0.75, -UPa + 0.75], pic: 'point', prof: [0.1, 0.04], wide: 0.42, len: 1.25, cup: 0.15, r0: 0.3 }], colours: { tip: '#6a8e62', base: '#7a6a56', streak: '#b04a5c' } }],
    centre: { kind: 'none' }, sepals: 0, colours: { tip: '#f6a024', base: '#ee7a10', streak: '#e85a0c', back: '#e8801a', sepal: '#4a6a3a' }, carry: { how: 'single', nod: 1.2 } },
  // FLORA MAKER: new flowers made from settings alone (no new code), each from its photographs (reference/flora-maker/<id>/).
  // a garden tulip: three outer and three inner broad petals in a deep goblet, six dark stamens and a pale pistil inside
  tulip: { label: 'Tulip', shape: 'goblet', size: 0.062, petals: 3, petal: 'spoon', wide: 0.92, modelFrom: 0.15, sideCard: true, keepAll: true, centre: { kind: 'none' }, sepals: 0, jitter: { len: [0.97, 1.02], prof: 0.03, turn: 0.05 }, bud: { width: 2.3, len: 1.5, green: 1.3, sides: 8 }, fade: { brown: 0.6, shrink: 1, drop: 3 }, seed: { kind: 'capsule', a: '#4a5a2a', b: '#8a9a5a', r: 0.56, len: 0.72 }, colours: { tip: '#e42a2e', base: '#5e0812', streak: '#2a0a10', back: '#b0141c', sepal: '#5a8a44' }, carry: { how: 'single', nod: 0.05 } },          // (critic 1: a closed goblet at Normal too, not an open cup; deep at the foot; a big egg of a bud; petals fall rather than brown)
  tulipYellow: { label: 'Tulip (yellow)', shape: 'goblet', size: 0.062, petals: 3, petal: 'spoon', wide: 0.92, modelFrom: 0.15, sideCard: true, keepAll: true, centre: { kind: 'none' }, sepals: 0, jitter: { len: [0.97, 1.02], prof: 0.03, turn: 0.05 }, bud: { width: 2.3, len: 1.5, green: 1.3, sides: 8 }, fade: { brown: 0.6, shrink: 1, drop: 3 }, seed: { kind: 'capsule', a: '#4a5a2a', b: '#8a9a5a', r: 0.56, len: 0.72 }, colours: { tip: '#f8d43a', base: '#9a9a26', streak: '#7a8a2a', back: '#e2b416', sepal: '#5a8a44' }, carry: { how: 'single', nod: 0.05 } },          // (green at the foot, as a yellow tulip is)
  // a Shasta daisy: the big garden daisy, many broad white rays notched at their tips round a flat golden disc
  shastaDaisy: { label: 'Shasta daisy', shape: 'ring', size: 0.09, petals: 22, petal: 'notch', wide: 0.36, petalLen: 1.5, top: 'head', modelFrom: 0.15, keepAll: true, centre: { kind: 'disc', size: 0.36, high: 0.55 }, bracts: 1, bud: { width: 1.3, sides: 6 }, seed: { kind: 'disc', a: '#5a4a24', b: '#8a7a46', r: 0.42 }, colours: { tip: '#f6f5ee', base: '#c8c6b6', streak: '#d8d6c4', centre: '#c8960e', centre2: '#f0c21a', back: '#3e6a2a' }, carry: { how: 'single', nod: 0.6 } },          // (critic 1: long rays round a big domed disc, grey at their feet; at the card tiers the many-rayed head picture)
  // a field poppy: four broad silky scarlet petals with a black blotch at the foot, a ring of dark stamens round a green
  // seed capsule topped with its star of stigma rays; over, the pepper-pot capsule
  fieldPoppy: { label: 'Field poppy', shape: 'cup', size: 0.075, petals: 4, petal: 'round', wide: 1.35, cup: 0.22, profile: [1.0, 1.38], modelFrom: 0.15, keepAll: true, top: 'cupTop', topThird: '#2a2430', topBase: '#a01208', centre: { kind: 'none' }, sepals: 0, shade: { through: 0.6 }, filaments: { n: 24, len: 0.36, width: 0.03, anther: 0.08, spread: 0.85, lean: 0.95 }, pistil: { len: 0.3, width: 0.34, stigma: 0.24, lobes: 8 }, bud: { green: 1.6, sides: 8 }, fade: { brown: 0.2, shrink: 1, drop: 6 }, seed: { kind: 'capsule', a: '#5e6a4a', b: '#a8b08a', r: 0.55, len: 0.55 }, colours: { tip: '#e2240e', base: '#24080a', streak: '#b81a0a', filament: '#2a1a26', anther: '#1e1628', pistil: '#7a9a4a', stigma: '#3a2c44', back: '#4a7030' }, carry: { how: 'single', nod: 0.12, budNod: 2.5 } },          // (critic 1: modelled from Normal, so its middle is the same at both; buds hang until they open; petals fall in a day, leaving the urn)
  // FANTASY: a giant flytrap's head: two red-mouthed lobes hinged at the stalk, cupped and opening like a clam, a fringe of
  // long green teeth round their rims (the teeth are thin rays under each lobe, longer than it); all settings
  flytrap: { label: 'Giant flytrap', shape: 'cup', size: 0.2, modelFrom: 0.05, fixed: true, always: true, keepAll: true, topThird: '#c81e24', layers: [{ at: [0, Math.PI], pic: 'round', prof: [0.5, 0.62], wide: 1.3, cup: 0.22 }], extra: [{ size: 0.2, layers: [{ at: [0, Math.PI], pic: 'round', prof: [0.53, 0.65], wide: 1.32, cup: 0.22 }], colours: { tip: '#6e9a34', base: '#4a7a2a', streak: '#4a7a2a', back: '#4a7a2a' } }, { size: 0.2, layers: [{ at: [-0.84, -0.63, -0.42, -0.21, 0, 0.21, 0.42, 0.63, 0.84].flatMap((a) => [a, a + Math.PI]), pic: 'ray', prof: [0.51, 0.66], wide: 0.05, len: 1.24, cup: 0 }], colours: { tip: '#c4d870', base: '#7aa034', streak: '#7aa034', back: '#7aa034' } }], jitter: { len: [0.97, 1.03], prof: 0.03, turn: 0 }, centre: { kind: 'none' }, sepals: 0, colours: { tip: '#c81e24', base: '#6a0812', streak: '#4a0610', back: '#5e8e2e' }, carry: { how: 'single', nod: 0.55 } },          // (critic 1: two flat lobes open like a clam, red inside and green outside (a green lobe just behind each red one), pale green teeth along their rims; a trap all season)
  // FANTASY: a moonbell: pale blue bells hanging down a stalk, glowing a little of themselves, their pistil and anthers
  // glowing bright, their seed pods glowing as they ripen (glow per part)
  moonbell: { label: 'Moonbell', shape: 'bell', size: 0.045, deep: 1.25, petals: 5, wide: 1.15, cup: 0.55, profile: [0.26, 0.5], modelFrom: 0.15, bud: { sides: 6 }, filaments: { n: 5, len: 0.95, width: 0.03, anther: 0.12, spread: 0.4, lean: 0.12 }, pistil: { len: 1.25, width: 0.07, stigma: 0.2, lobes: 3 }, glow: { petals: 0.6, centre: 1, fruit: 0.35, green: 0.1 }, fade: { brown: 0.6, shrink: 0.8, drop: 7 }, seed: { kind: 'capsule', a: '#3a5a6a', b: '#6a9aa0', r: 0.28, len: 0.7 }, colours: { tip: '#a8c4ff', base: '#4a66c8', streak: '#5a78c8', filament: '#c8f4ff', anther: '#eafff4', pistil: '#bafff0', stigma: '#eaffff', back: '#8aa6e6' }, carry: { how: 'spike', n: 6, len: 0.7, out: 0.7, nod: 2.6, stand: 0.45 } },          // (critic 1: closed bells with a flared mouth, pale blue inside and out, hanging from arched stalks along the stem; they glow more)
  // FLORA FANTASY 1: the eye flower's head: one big flat head, ivory petals round a ring of deep teal flecked with amber
  // and a large dark middle (after a gazania's ring and an anemone's dark eye), facing out from a stout stalk; it turns to
  // follow a visitor and folds its petals up over its middle at night (the recipe's fx)
  eyeFlower: { label: 'Eye flower', shape: 'ring', size: 0.56, petals: 11, rings: 1, petal: 'round', wide: 0.72, petalLen: 0.9, profile: [0.95, 1.3], modelFrom: 0.05, always: true, keepAll: true, top: 'head', centre: { kind: 'disc', size: 0.2, high: 0.5 }, bracts: 1, extra: [{ size: 0.3, layers: [{ n: 16, pic: 'round', prof: [1.35, 1.52], wide: 0.75, cup: 0.12 }], colours: { tip: '#c6eef4', base: '#2e8aa6', streak: '#e8fbff', back: '#1a4a5a' } }], colours: { tip: '#3c5258', base: '#1a2428', streak: '#56707a', centre: '#020203', centre2: '#0a0e12', back: '#22302e' }, carry: { how: 'single', nod: 0.95 } },
  // (FLORA DESERT) the desert plants' flowers, each held against photographs (reference/flora/<plant>/flower.jpg)
  // prickly pear: a wide cup of waxy lemon-yellow petals round a boss of yellow-green stamens, sitting on the pad's rim;
  // over, the fruit (a tuna): a red-purple barrel as long as the flower was wide
  opuntia: { label: 'Prickly pear', shape: 'cup', size: 0.075, petals: 13, petal: 'round', layers: [{ n: 6, rings: 1, pic: 'round', prof: [1.05, 1.38], wide: 1.1, cup: 0.3 }, { n: 5, rings: 1, pic: 'round', prof: [0.75, 1.05], wide: 1.0, cup: 0.35, turn: 0.5 }], centre: { kind: 'stamens', size: 0.5 }, sepals: 0, colours: { tip: '#f4d82c', base: '#e6b41a', streak: '#cfa012', centre: '#c4c45a', centre2: '#e6e470', back: '#6a8a3a' }, carry: { how: 'single', nod: 0.15 }, seed: { kind: 'hip', a: '#5e0a30', b: '#c22458', r: 0.75, len: 1.5 } },
  // barrel cactus: a ring of orange-red cups round the woolly crown; over, a crown of yellow fruits like little pineapples
  barrel: { label: 'Barrel cactus', shape: 'cup', size: 0.06, petals: 14, petal: 'point', layers: [{ n: 14, rings: 1, pic: 'point', prof: [0.95, 1.25], wide: 0.5, cup: 0.25 }], centre: { kind: 'stamens', size: 0.42 }, sepals: 0, colours: { tip: '#ec6a1c', base: '#c63c12', streak: '#a82a0c', centre: '#d4ac2c', centre2: '#f2d040', back: '#8a8a3a' }, carry: { how: 'single', nod: 0.1 }, seed: { kind: 'hip', a: '#a8820e', b: '#f4d64c', r: 0.8, len: 1.2 } },
  // teddy-bear cholla: small pale green-yellow cups at the joint tips; over, knobbly yellow fruit
  cholla: { label: 'Cholla', shape: 'cup', size: 0.035, petals: 8, petal: 'round', layers: [{ n: 8, rings: 1, pic: 'round', prof: [1.0, 1.3], wide: 0.95, cup: 0.3 }], centre: { kind: 'stamens', size: 0.45 }, sepals: 0, colours: { tip: '#d4dc50', base: '#a8b830', streak: '#909a28', centre: '#d0b040', centre2: '#ecd060', back: '#7a9a3a' }, carry: { how: 'single', nod: 0.2 }, seed: { kind: 'hip', a: '#8a8a28', b: '#d8d060', r: 0.5, len: 0.8 } },
  // ocotillo: a dense upright spike of scarlet tubes at every whip's tip (a paintbrush-like head card)
  ocotillo: { label: 'Ocotillo', shape: 'trumpet', size: 0.13, deep: 1.6, petals: 5, centre: { kind: 'none' }, card: { pic: 'brush', n: 3, w: 1.15, h: 3.6 }, colours: { tip: '#ec3a1c', base: '#b81c10', streak: '#9a1408', back: '#7a3a22' }, carry: { how: 'single', nod: 0.05 }, seed: { kind: 'dry', a: '#5a3a22', b: '#9a7a52', w: 0.6, h: 2.6 } },
  // red yucca: coral-pink tubes hanging loosely all down a long thin arching stalk
  redYucca: { label: 'Red yucca', shape: 'trumpet', size: 0.03, deep: 1.4, petals: 6, centre: { kind: 'none' }, card: { pic: 'raceme', n: 3, w: 3.6, h: 10 }, colours: { tip: '#ec6a5a', base: '#c42c46', streak: '#a42038', back: '#8a3a40' }, carry: { how: 'spike', n: 26, len: 0.5, out: 1.0, nod: 1.7, taper: 0.75 }, seed: { kind: 'capsule', a: '#3e3a24', b: '#7e6e44', r: 0.4, len: 0.9 } },
  // century plant: dense upturned clusters of yellow tubes at the ends of the pole's short branches, a candelabra
  agave: { label: 'Century plant', shape: 'ring', size: 0.42, card: { pic: 'umbel', n: 2, w: 1, h: 0.62, foot: 0.75, top: { pic: 'corymb', w: 1.0, at: 0.8, dome: 0.35 } }, colours: { tip: '#ecc83c', base: '#b8962c', centre2: '#d0a020', back: '#6a7a3a' }, carry: { how: 'single', nod: 0.05 }, seed: { kind: 'dry', a: '#4e3e24', b: '#8a7450', w: 0.9, h: 0.6 } },
  // creosote bush: small yellow flowers of five twisted petals; over, a fuzzy white seed ball
  creosote: { label: 'Creosote bush', shape: 'cup', size: 0.022, petals: 5, petal: 'round', layers: [{ n: 5, rings: 1, pic: 'round', prof: [1.15, 1.45], wide: 0.85, cup: 0.15 }], centre: { kind: 'stamens', size: 0.4 }, sepals: 5, colours: { tip: '#f2d020', base: '#e0b412', streak: '#c89a10', centre: '#c8a020', centre2: '#ecc840', back: '#5a6a2a' }, carry: { how: 'single', nod: 0.3 }, seed: { kind: 'clock', a: '#c8c2b2', b: '#faf8f2', r: 0.6 } },
  joshua: { label: 'Joshua tree', shape: 'bell', size: 0.08, card: { pic: 'bells', n: 3, w: 1.5, h: 2.5 }, colours: { tip: '#ecead0', base: '#cfcc9a', back: '#7a8a4a' }, carry: { how: 'single', nod: 0.05 }, seed: { kind: 'dry', a: '#5a5a32', b: '#9e9c62', w: 0.9, h: 0.7 } },          // (FLORA PALMS: a dense cream-green cluster of waxy bells at an arm's end)
  // rabbitbrush: flat-topped heads of tiny golden flowers at every twig's end (drawn by the cardful, as a cloud)
  rabbitbrush: { label: 'Rabbitbrush', shape: 'ring', size: 0.012, petals: 5, colours: { tip: '#f0c818', base: '#d8a810', centre: '#c89010', centre2: '#e8b820', back: '#7a8a5a' }, carry: { how: 'cluster', n: 8 }, seed: { kind: 'dry', a: '#a89a7a', b: '#e8e0cc', w: 0.9, h: 0.9 } },
  // (FLORA BROADLEAF 2) the flowering trees' flowers, drawn by the cardful (each with a blossom picture of its own, `cell`
  // on the recipe's socket): a redbud's small magenta pea flowers crowding the bare twigs; a dogwood's four broad white
  // bracts round a green knob, facing up (and its pink one); a jacaranda's violet-blue trumpets in loose cones
  redbud: { label: 'Redbud', shape: 'cup', size: 0.012, petals: 5, petal: 'round', centre: { kind: 'none' }, colours: { tip: '#ec5cb0', base: '#b82a80', streak: '#9a1a6a', centre2: '#3a2a26', back: '#5a2a3a' }, carry: { how: 'cluster', n: 6 } },
  dogwood: { label: 'Flowering dogwood', shape: 'cup', size: 0.09, petals: 4, petal: 'notch', centre: { kind: 'stamens', size: 0.22 }, colours: { tip: '#f6f4ec', base: '#dcdcc4', streak: '#c8c8a8', centre: '#7a8a2a', centre2: '#a8b048', back: '#6a8a3a' }, carry: { how: 'single', nod: 0 } },
  dogwoodPink: { label: 'Pink dogwood', shape: 'cup', size: 0.09, petals: 4, petal: 'notch', centre: { kind: 'stamens', size: 0.22 }, colours: { tip: '#ec9ab8', base: '#c85a86', streak: '#b04a74', centre: '#7a8a2a', centre2: '#a8b048', back: '#6a8a3a' }, carry: { how: 'single', nod: 0 } },
  jacaranda: { label: 'Jacaranda', shape: 'trumpet', size: 0.04, deep: 1.3, petals: 5, centre: { kind: 'none' }, colours: { tip: '#a898ea', base: '#7c68cc', streak: '#6a56b4', centre2: '#5a4a3a', back: '#5a6a3a' }, carry: { how: 'cluster', n: 12 } },
  // (FLORA SHRUBS) the shrubs' flowers. Heads big enough to read one by one are crossed cards of a whole head from the side
  // (the `heads` sheet's pictures, tinted): a lilac's upright cone of tiny florets, a lavender's slim spike, a hydrangea's
  // and a rhododendron's round head; the rest are drawn by the cardful (each recipe names its blossom picture)
  lilac: { label: 'Lilac', shape: 'cup', size: 0.24, fade: { brown: 0.85, shrink: 0.12, drop: 5, cards: true }, card: { pic: 'thyrse', n: 2, w: 1.15, h: 1.6, foot: 0.05 }, colours: { tip: '#c4aae0', base: '#9a76c4', centre2: '#9a76c4', back: '#4c6a30', faded: '#7a6248' }, carry: { how: 'single', nod: 0.12 } },
  lilacWhite: { label: 'White lilac', shape: 'cup', size: 0.24, fade: { brown: 0.85, shrink: 0.12, drop: 5, cards: true }, card: { pic: 'thyrse', n: 2, w: 1.15, h: 1.6, foot: 0.05 }, colours: { tip: '#f4f2ea', base: '#d8d8c4', back: '#5a7a3a', faded: '#8a7a5a' }, carry: { how: 'single', nod: 0.12 } },
  hydrangea: { label: 'Hydrangea', shape: 'cup', size: 0.28, card: { pic: 'mophead', n: 3, w: 1, h: 0.9, foot: 0.08, top: { pic: 'mophead', w: 0.9, at: 0.45, dome: 0.45 } }, fade: { brown: 0.9, shrink: 0.95, drop: 9 }, colours: { tip: '#9eaae6', base: '#7a6cc0', centre2: '#7a6cc0', back: '#5a7a3a', faded: '#b49c78' }, carry: { how: 'single', nod: 0.15 } },          // (fading to papery tan and staying on the bush, as the real heads do)
  hydrangeaPink: { label: 'Hydrangea (pink)', shape: 'cup', size: 0.28, card: { pic: 'mophead', n: 3, w: 1, h: 0.9, foot: 0.08, top: { pic: 'mophead', w: 0.9, at: 0.45, dome: 0.45 } }, fade: { brown: 0.9, shrink: 0.95, drop: 9 }, colours: { tip: '#ec9ec4', base: '#c8648e', centre2: '#c8648e', back: '#5a7a3a', faded: '#b49c78' }, carry: { how: 'single', nod: 0.15 } },
  rhododendron: { label: 'Rhododendron', shape: 'cup', size: 0.22, fade: { brown: 0.85, shrink: 0.12, drop: 5, cards: true }, card: { pic: 'truss', n: 3, w: 1.1, h: 0.95, foot: 0.12, top: { pic: 'truss', w: 1.0, at: 0.5, dome: 0.6 } }, colours: { tip: '#e0609e', base: '#a8306e', centre2: '#a8306e', back: '#4a6a30', faded: '#6a4a3a' }, carry: { how: 'single', nod: 0.05 } },
  lavender: { label: 'Lavender', shape: 'cup', size: 0.02, card: { pic: 'lupine', n: 2, w: 0.75, h: 4.4, foot: 0.02 }, colours: { tip: '#7058b8', base: '#4a3696', back: '#6a7a5a', faded: '#7a6a5a', centre2: '#5e6e50' }, carry: { how: 'single', nod: 0.04 } },
  heather: { label: 'Heather', shape: 'bell', size: 0.02, card: { pic: 'heathSpike', n: 2, w: 1.0, h: 4.0, foot: 0.02 }, colours: { tip: '#d896c8', base: '#b072a6', streak: '#9a6090', centre2: '#8a5a7a', back: '#4a5a32', faded: '#7a4a3a' }, carry: { how: 'single', nod: 0.08 } },
  gorse: { label: 'Gorse', shape: 'cup', size: 0.018, petals: 5, petal: 'round', centre: { kind: 'none' }, colours: { tip: '#f6d424', base: '#e0aa10', streak: '#c88a08', centre2: '#3a3a1e', back: '#4a5a2a' }, carry: { how: 'cluster', n: 6 } },
  yew: { label: 'Yew', shape: 'cup', size: 0.004, petals: 4, petal: 'round', centre: { kind: 'none' }, colours: { tip: '#8a8a4e', base: '#6a6a3a', streak: '#5a5a32', centre2: '#4a5a32', back: '#2a3a22' }, carry: { how: 'cluster', n: 4 } },          // (FLORA GROUND: tiny, hardly seen; the red berry cups follow)
  holly: { label: 'Holly', shape: 'cup', size: 0.007, petals: 4, petal: 'round', centre: { kind: 'none' }, colours: { tip: '#f4f2e8', base: '#dcdcc8', streak: '#c8c8b0', centre2: '#5a6a3a', back: '#3a5a2a' }, carry: { how: 'cluster', n: 6 } },
  blueberry: { label: 'Blueberry', shape: 'bell', size: 0.009, deep: 1.3, petals: 5, colours: { tip: '#f6f2ea', base: '#e8d8d0', streak: '#d0b0b0', centre2: '#c8d0a0', back: '#5a7a40' }, carry: { how: 'cluster', n: 8 } },
  elderberry: { label: 'Elderberry', shape: 'ring', size: 0.006, petals: 5, colours: { tip: '#f4f0dc', base: '#e2dcbc', centre: '#d8c880', centre2: '#e8dca0', back: '#5a7a3a' }, carry: { how: 'cluster', n: 40 } },
  manzanita: { label: 'Manzanita', shape: 'bell', size: 0.007, deep: 1.2, petals: 5, colours: { tip: '#f6dcdc', base: '#e4a8b4', streak: '#c87a8a', centre2: '#8a4a4a', back: '#6a4a3a' }, carry: { how: 'cluster', n: 8 } },
  // ---- FLORA FLOWERS 2: the ten flowers of the Plant list (each set against its photographs, reference/flora/<id>/)
  // FOXGLOVE: long purple-pink tubes, spotted inside, hanging from one side of a tall spire, opening from the bottom up
  foxglove: { label: 'Foxglove', shape: 'bell', bellTop: 0.8, thinTo: 0.26, openFirst: true, size: 0.055, deep: 1.5, petals: 5, wide: 1.0, profile: [0.28, 0.14, 0.55], bellPic: 'tube', bellWide: 0.95, centre: { kind: 'none' }, sepals: 5, colours: { tip: '#b8579c', base: '#cc8ab8', streak: '#5a1a40', back: '#4a6a30' }, seed: { kind: 'capsule', a: '#4a4a2a', b: '#8a8456', r: 0.3, len: 0.6 }, carry: { how: 'spike', n: 44, len: 0.5, out: 1.25, nod: 1.9, side: 2.3, taper: 0.55, stand: 0.28, open: [0.25, -0.75] } },
  foxgloveWhite: { label: 'Foxglove (white)', shape: 'bell', bellTop: 0.8, thinTo: 0.26, openFirst: true, size: 0.055, deep: 1.5, petals: 5, wide: 1.0, profile: [0.28, 0.14, 0.55], bellPic: 'tube', bellWide: 0.95, centre: { kind: 'none' }, sepals: 5, colours: { tip: '#eeeae0', base: '#f4f0e6', streak: '#7a3a4a', back: '#4a6a30', sepal: '#5a7a3a' }, seed: { kind: 'capsule', a: '#4a4a2a', b: '#8a8456', r: 0.3, len: 0.6 }, carry: { how: 'spike', n: 44, len: 0.5, out: 1.25, nod: 1.9, side: 2.3, taper: 0.55, stand: 0.28, open: [0.25, -0.75] } },
  // TIGER LILY: big orange flowers nodding from the top of the stem, their six petals curled right back, spotted dark,
  // long stamens hanging out of them
  tigerLily: { label: 'Tiger lily', shape: 'cup', size: 0.17, petals: 6, layers: [{ n: 6, rings: 1, pic: 'spotted', prof: [0.4, 1.15, 1.95, 2.7, 3.35, 3.95], most: 4.2, wide: 0.6, cup: 0.45, len: 1.3 }], centre: { kind: 'none' }, sepals: 0, modelFrom: 0.75, top: 'turkTop', topBase: '#d8561a', topThird: '#3a1a0e', hang: { side: 'turkSide' }, filaments: { n: 6, len: 1.3, width: 0.04, anther: 0.14, spread: 0.3, lean: 0.42 }, pistil: { len: 1.2, width: 0.05, stigma: 0.12, lobes: 3 }, bud: { len: 2.2, width: 0.7, sides: 6, green: 1.2 }, colours: { tip: '#e85a18', base: '#ee7424', streak: '#3a140a', filament: '#d8743a', anther: '#4a1a0e', pistil: '#c88a4a', stigma: '#5a2a1a', back: '#4a6a2a', sepal: '#5a8a30' }, seed: { kind: 'capsule', a: '#4a5a2a', b: '#8a9a5a', r: 0.32, len: 0.7 }, carry: { how: 'spike', n: 6, len: 0.32, out: 1.3, arch: 1.05, stand: 1.05, drop: 0.35, face: 0.3, taper: 0.85, open: [0.4, -0.7] } },          // (FLORA FLOWERS 2 FIX: big heads hanging face down from arched stalks, the petals curled right back into a ball, long stamens hanging below)
  // REGAL LILY: white trumpets with a yellow throat, flushed purple outside, held out level from the top of the stem
  regalLily: { label: 'Regal lily', shape: 'trumpet', size: 0.13, deep: 1.15, petals: 6, wide: 0.95, profile: [0.14, 0.4, 1.45], bellPic: 'trumpetSide', modelFrom: 0.6, centre: { kind: 'none' }, filaments: { n: 6, len: 0.85, width: 0.035, anther: 0.12, spread: 0.3, lean: 0.25 }, pistil: { len: 0.95, width: 0.05, stigma: 0.14, lobes: 3 }, colours: { tip: '#f8f6ee', base: '#e0cc58', streak: '#a86a7a', filament: '#e8e0b0', anther: '#c88a1a', pistil: '#c8d0a0', stigma: '#8a9a5a', back: '#5a7a3a', sepal: '#6a7a4a' }, seed: { kind: 'capsule', a: '#4a5a2a', b: '#8a9a5a', r: 0.3, len: 0.75 }, carry: { how: 'spike', n: 4, len: 0.22, out: 1.4, nod: 1.15, arch: 0.7, stand: 0.95, drop: 0.05, face: 1.3, taper: 0.85, open: [0.3, -0.6] } },          // (FLORA FLOWERS 2 FIX: on the tiger lily's arched stalks, its trumpets held out level or a little down)
  // IRIS: three standards upright and curving in, three falls arching out and hanging, each fall with its yellow beard
  iris: { label: 'Iris', shape: 'cup', size: 0.1, petals: 6, layers: [{ at: [0, TAU / 3, 2 * TAU / 3], pic: 'round', prof: [0.42, 0.15, -0.12], wide: 0.72, len: 0.72, cup: 0.45 }, { at: [Math.PI / 3, Math.PI, 5 * Math.PI / 3], pic: 'fall', prof: [1.3, 2.05, 2.55], wide: 0.95, len: 1.15, cup: 0.25 }], centre: { kind: 'none' }, sepals: 0, modelFrom: 0.3, top: 'irisTop', topThird: '#e8c020', colours: { tip: '#8058b4', base: '#9a7cc8', streak: '#e8c020', back: '#5a7a3a' }, seed: { kind: 'capsule', a: '#4a5a2a', b: '#8a9a5a', r: 0.35, len: 0.8 }, carry: { how: 'single', nod: 0.06 } },
  // YELLOW FLAG: the iris of the water's edge: yellow, small standards, brown veins at the falls' foot
  irisYellow: { label: 'Yellow flag iris', shape: 'cup', size: 0.09, petals: 6, layers: [{ at: [0, TAU / 3, 2 * TAU / 3], pic: 'round', prof: [0.35, 0.2, 0.05], wide: 0.55, len: 0.55, cup: 0.35 }, { at: [Math.PI / 3, Math.PI, 5 * Math.PI / 3], pic: 'fall', prof: [1.0, 1.8, 2.3], wide: 0.85, cup: 0.25 }], centre: { kind: 'none' }, sepals: 0, modelFrom: 0.3, top: 'irisTop', topThird: '#8a5a20', colours: { tip: '#f2c814', base: '#e8b40c', streak: '#7a4a1a', back: '#5a7a3a' }, seed: { kind: 'capsule', a: '#4a5a2a', b: '#8a9a5a', r: 0.35, len: 0.9 }, carry: { how: 'single', nod: 0.06 } },
  // FIREWEED: a long loose spike of magenta four-petal flowers, open below and in bud above, then fluffy white seed
  fireweed: { label: 'Fireweed', shape: 'cup', size: 0.03, card: { pic: 'fireSpike', n: 3, w: 4.0, h: 12, foot: 0.02 }, colours: { tip: '#b8409e', base: '#7a2a66', back: '#5a6a3a', sepal: '#6a5a3a' }, seed: { kind: 'pods', a: '#6e3226', b: '#ddd4ce', w: 0.55, h: 1.05 }, carry: { how: 'spike', len: 0.36 } },
  // PURPLE CONEFLOWER: drooping pink-purple rays round a raised, spiny, orange-brown cone
  coneflower: { label: 'Purple coneflower', shape: 'ring', size: 0.12, petals: 15, petal: 'notch', wide: 0.26, profile: [2.0, 2.6], jitter: { len: [0.9, 1.08], prof: 0.22, turn: 0.12 }, modelFrom: 0.15, keepAll: true, topDeep: 0.45, centre: { kind: 'disc', size: 0.42, high: 0.6 }, bracts: 1, colours: { tip: '#dc7aa8', base: '#bc5688', streak: '#c25e92', centre: '#5a2008', centre2: '#9a4a1c', back: '#3e5a2a' }, seed: { kind: 'disc', a: '#2a1a0c', b: '#5a3a1a', r: 0.46 }, carry: { how: 'single', nod: 0.25 } },
  // BLACK-EYED SUSAN: golden rays round a dark brown-black dome, many heads to a clump
  blackEyedSusan: { label: 'Black-eyed Susan', shape: 'ring', size: 0.07, petals: 13, petal: 'round', wide: 0.4, profile: [1.5, 1.78], top: 'susanTop', topThird: '#1e1008', topDeep: 0.3, centre: { kind: 'disc', size: 0.32, high: 0.9 }, bracts: 1, colours: { tip: '#f4ba00', base: '#e6a000', streak: '#c87a00', centre: '#1a0e06', centre2: '#3a2210', back: '#3e5a28' }, seed: { kind: 'disc', a: '#1a120a', b: '#3a2a1a', r: 0.42 }, carry: { how: 'single', nod: 0.3 } },
  // BUTTERCUP: small glossy bright-yellow cups of five round petals on thin branching stems
  buttercup: { label: 'Buttercup', shape: 'cup', size: 0.022, petals: 5, petal: 'round', layers: [{ n: 5, rings: 1, pic: 'round', prof: [0.8, 1.2], wide: 1.25, cup: 0.42 }], centre: { kind: 'stamens', size: 0.42, flat: true }, sepals: 5, shade: { heart: 0.55, through: 0.45 }, colours: { tip: '#f6d200', base: '#eab400', streak: '#d49c00', centre: '#c8a020', centre2: '#ecc830', back: '#5a7a30' }, seed: { kind: 'capsule', a: '#3e5a24', b: '#7a9a46', r: 0.36, len: 0.5 }, carry: { how: 'single', nod: 0.2 } },
  // BLEEDING HEART: rows of pink hearts, each with a white drop, hanging under arching stems
  bleedingHeart: { label: 'Bleeding heart', shape: 'bell', bellTop: 0.8, thinTo: 0.08, size: 0.042, deep: 1.0, petals: 2, layers: [{ n: 2, rings: 1, pic: 'round', prof: [1.25, 0.55, 0.12], wide: 1.4, cup: 0.6 }], extra: [{ size: 0.01, deep: 1.1, layers: [{ n: 2, rings: 1, pic: 'inner', prof: [0.12, 0.04], wide: 0.8, cup: 0.4, turn: 1.57 }], colours: { tip: '#f6f2ee', base: '#eee6e2', streak: '#dcd0cc' } }], bellPic: 'locket', bellWide: 1.1, centre: { kind: 'none' }, sepals: 0, colours: { tip: '#e23c7c', base: '#f4f0ec', streak: '#b42e5c', back: '#5a7a4a' }, seed: { kind: 'capsule', a: '#4a5a2a', b: '#8a9a5a', r: 0.25, len: 0.9 }, carry: { how: 'spike', n: 9, len: 0.5, out: 1.3, nod: 3.0, side: 0.5, taper: 0.55, stand: 0.4, open: [0.3, -0.3] } },
  // COSMOS: open flowers of eight broad toothed petals round a small yellow middle (pink; a field mixes in white and deep
  // magenta, by each copy's own flower colour)
  cosmos: { label: 'Cosmos', shape: 'ring', size: 0.1, petals: 8, petal: 'notch', wide: 0.6, profile: [1.56, 1.6], top: 'cosmosTop', topScale: 0.95, topBase: '#c4508e', topThird: '#e2b41a', centre: { kind: 'disc', size: 0.22, high: 0.5 }, bracts: 1, colours: { tip: '#e47cbc', base: '#c4509c', streak: '#b44a84', centre: '#c88a10', centre2: '#e8b820', back: '#4a7a30' }, seed: { kind: 'disc', a: '#2a2a14', b: '#5a4a24', r: 0.3 }, carry: { how: 'single', nod: 0.35 } },
  // (FLORA CROPS: the crops' own flowers) a squash's big golden trumpet, open for a morning; a tomato's small yellow stars,
  // nodding in a bunch; a cotton's cream cup that turns pink and red on its second day as it fades
  squash: { label: 'Squash flower', shape: 'trumpet', size: 0.14, deep: 1.0, petals: 5, wide: 1.15, colours: { tip: '#f6b21a', base: '#e88a0c', streak: '#d27a0a', back: '#5a7a30', faded: '#9a7a3a' }, centre: { kind: 'stamens', size: 0.32 }, carry: { how: 'single', nod: 0.5 } },
  tomato: { label: 'Tomato flower', shape: 'cup', size: 0.014, petals: 5, petal: 'round', layers: [{ n: 5, rings: 1, pic: 'round', prof: [0.9, 1.3], wide: 0.8, cup: -0.25 }], centre: { kind: 'disc', size: 0.34, high: 1.2 }, sepals: 5, colours: { tip: '#f4d81c', base: '#e8c010', streak: '#d0a40a', centre: '#d8b414', centre2: '#ecd040', back: '#4a6a2a' }, carry: { how: 'cluster', n: 5, nod: 1.1 } },
  cotton: { label: 'Cotton flower', shape: 'cup', size: 0.042, petals: 5, petal: 'round', layers: [{ n: 5, rings: 1, pic: 'round', prof: [1.1, 1.5], wide: 1.25, cup: 0.5 }], centre: { kind: 'stamens', size: 0.32, flat: true }, sepals: 3, colours: { tip: '#f4e6a2', base: '#e6d07a', streak: '#c89a7a', centre: '#e0c860', centre2: '#f0dc80', back: '#4a6a2a', faded: '#b8386a' }, fade: { brown: 0.85, shrink: 0.9, drop: 0.6 }, carry: { how: 'single', nod: 0.1 } },
  // (FLORA VINES) WISTERIA: long drooping chains of lilac-purple pea flowers, palest and open at the top, buds at the tip,
  // hanging from short stalks under the vine (a white variety); after flowering they drop, leaving the stalks
  wisteria: { label: 'Wisteria', shape: 'cup', size: 0.17, card: { pic: 'wisteria', n: 2, w: 1.1, h: 4.6, greenBud: false }, fade: { brown: 0.5, shrink: 0.25, drop: 6, cards: true }, colours: { tip: '#bca4ea', base: '#7658bc', back: '#5a6a3a', sepal: '#6a7a3a', faded: '#8a7a6a' }, carry: { how: 'spike', beyond: 0.36 } },          // (a little deeper, FLORA VINES FIX: from across a garden the chains read as lilac, not as a pale haze)
  wisteriaWhite: { label: 'Wisteria (white)', shape: 'cup', size: 0.17, card: { pic: 'wisteria', n: 2, w: 1.1, h: 4.6, greenBud: false }, fade: { brown: 0.5, shrink: 0.25, drop: 6, cards: true }, colours: { tip: '#f8f6ee', base: '#c4bcc4', back: '#6a7a4a', sepal: '#6a7a3a', faded: '#a09a86' }, carry: { how: 'spike', beyond: 0.36 } },
  // GRAPES: a bunch hanging from its stalk, green and small after the vine flowers, swelling and turning purple as it ripens
  // (the bloom's stage: buds 0, green 1, ripe purple 2: the `faded` colour is the ripe one)
  grapes: { label: 'Grapes', shape: 'cup', size: 0.2, stageVary: 0.15, card: { pic: 'grapes', n: 2, w: 1.25, h: 2, greenBud: false }, fade: { brown: 0.92, shrink: 1, drop: 0, cards: false }, colours: { tip: '#c2d27a', base: '#4e6a24', back: '#4e6a24', sepal: '#4e6a24', faded: '#3a2244' }, seed: { w: 1, h: 1, a: '#1e1c36', b: '#55507a' }, carry: { how: 'spike', beyond: 0.17 } },          // (seed: ripe, a bunch keeps its size, as grapes swell, not shrink like a pod, and goes blue-black with a dusty bloom: FLORA VINES FIX)
  // MORNING GLORY: wide blue-violet funnels, the throat white, five pale bands to the rim, opening up and out from the vine
  morningGlory: { label: 'Morning glory', shape: 'trumpet', size: 0.14, deep: 0.7, petals: 5, wide: 1.45, centre: { kind: 'none' }, colours: { tip: '#3f7ce6', base: '#f4f4ea', streak: '#7aa0ee', back: '#6a8ad8', sepal: '#4e7a34', faded: '#7a5a8a' }, carry: { how: 'single', nod: 0.35 } },
};
