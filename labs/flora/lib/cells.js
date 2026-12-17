// THE LEAF PICTURES a style's atlas can hold, and where each one sits. Plain numbers, no drawing: the grower needs them to
// place a card's corners on its picture, the painters (paint.js) to know where to paint. The atlas is packed from the
// pictures a page actually uses, so a game with five plants carries a small atlas and the lab, with all of them, a big one.
// Every cell starts on a multiple of 64 pixels, so the small copies (mipmaps) of neighbours stay apart until they are a
// pixel or two across.
//   anchor: where the picture's stalk is: 'c' the middle, 'b' the middle of the bottom edge, 'l' the middle of the left edge
export const CELLS = {
  // leaf clumps: a twig's worth of leaves, the sky showing between them
  oak:       { w: 512, h: 512, anchor: 'c', what: 'Oak leaves: lobed, in a clump on its twigs' },
  oak2:      { w: 512, h: 512, anchor: 'c', what: 'Oak leaves, a looser clump' },
  beech:     { w: 512, h: 512, anchor: 'c', what: 'Beech: plain oval leaves' },
  poplar:    { w: 512, h: 512, anchor: 'c', what: 'Poplar: small triangle leaves, close together' },
  birch:     { w: 512, h: 512, anchor: 'c', what: 'Birch: leaves on thin hanging strands' },
  round:     { w: 512, h: 512, anchor: 'c', what: 'Aspen: round leaves on long stalks' },
  narrow:    { w: 512, h: 512, anchor: 'c', what: 'Narrow leaves (willow, olive, eucalyptus)' },
  bush:      { w: 512, h: 512, anchor: 'c', what: 'Bush leaves: small ovals, thick' },
  bush2:     { w: 512, h: 512, anchor: 'c', what: 'Bush leaves: small triangles' },
  dense:     { w: 512, h: 512, anchor: 'c', what: 'A thick mass of leaves (the shaded inside of a crown)' },
  // needles and scales
  spruce:    { w: 512, h: 512, anchor: 'l', what: 'A flat spruce or fir branch from above' },
  spruce2:   { w: 512, h: 512, anchor: 'l', what: 'A flat spruce branch, a second one' },
  spruceTop: { w: 512, h: 512, anchor: 'b', what: 'The pointed top of a spruce, from the side' },
  pine:      { w: 512, h: 512, anchor: 'b', what: 'Pine needles in brushes at the shoot ends' },
  pine2:     { w: 512, h: 512, anchor: 'b', what: 'Pine needles, a fuller brush' },
  ponderosa: { w: 512, h: 512, anchor: 'b', what: 'Long pine needles in big open brushes (ponderosa)' },
  scale:     { w: 512, h: 512, anchor: 'b', what: 'Juniper: cord-like scale leaves in a dense spray, a few berries' },
  bracken:   { w: 512, h: 512, anchor: 'b', what: 'Bracken: a fan of small fronds' },
  // small single things
  sage:      { w: 256, h: 256, anchor: 'b', what: 'Sagebrush: a sprig of small silver leaves' },
  heart:     { w: 256, h: 256, anchor: 'b', what: 'One big heart-shaped leaf with its veins' },
  whorl:     { w: 256, h: 256, anchor: 'c', what: 'A ring of thin green branchlets (horsetail), from above' },
  bloom:     { w: 256, h: 256, anchor: 'c', what: 'A small open flower, from above' },
  petals:    { w: 384, h: 256, anchor: 'c', what: 'Petals, one of each kind (a ray, a round one, a notched one, a pointed one), a tuft of stamens and a sepal: the Flower class\'s pictures' },
  head:      { w: 320, h: 320, anchor: 'c', what: 'A sunflower head: the seed disc and its ring of petals' },
  cone:      { w: 320, h: 320, anchor: 'b', what: 'A cone and a spore cone (small parts)' },
  // flowers by the cardful, and the Flower class's second sheet of parts
  blossom:   { w: 256, h: 256, anchor: 'c', what: 'Blossom: a bunch of open five-petal flowers and a few buds, the sky showing between (a twig\'s worth, as a leaf clump is a twig\'s worth of leaves)' },
  corymb:    { w: 256, h: 256, anchor: 'c', what: 'A flat head of many tiny flowers packed edge to edge (yarrow, elder); also a bunch of daisy-like heads far off' },
  petals2:   { w: 512, h: 256, anchor: 'c', what: 'More parts for the Flower class: a ruffled petal, a spoon petal, a lip with honey lines, a five-petal flower from above; a rose from above, a plain tepal, a green-marked inner petal, a pompom from above' },
  heads:     { w: 896, h: 256, anchor: 'b', what: 'Whole flower heads from the side, for crossed cards (as a grass tuft is crossed cards): a thistle on its spiny bulb, a lupine spike, a paintbrush, a column of yucca bells; a flat-topped head on its forked stalks and a hanging bell; a ball head; a thistle\'s tuft alone and its spiny ball alone (to be set one on the other at any size)' },
  // single leaves of the flowering plants, each from its stalk at the bottom edge
  palmate:   { w: 256, h: 256, anchor: 'b', what: 'A hand-shaped leaf: fingers spread from the top of its stalk (lupine)' },
  cordate:   { w: 256, h: 256, anchor: 'b', what: 'A heart-shaped leaf with a scalloped edge (violet)' },
  kidney:    { w: 256, h: 256, anchor: 'b', what: 'A round, shiny, kidney-shaped leaf (marsh marigold)' },
  trefoil:   { w: 256, h: 256, anchor: 'b', what: 'A leaf of three leaflets, each with rounded lobes (columbine)' },
  arrow:     { w: 128, h: 256, anchor: 'b', what: 'A big arrow-shaped leaf on a long stalk (balsamroot)' },
  pinnate:   { w: 128, h: 256, anchor: 'b', what: 'A feather of narrow toothed leaflets (marigold)' },
  roseLeaf:  { w: 256, h: 256, anchor: 'c', what: 'Rose leaves: toothed leaflets in fives and sevens, a spray of them' },
  strap:     { w: 128, h: 256, anchor: 'b', what: 'A smooth strap leaf with a pale middle line (snowdrop, yucca)' },
  lance:     { w: 128, h: 256, anchor: 'b', what: 'A plain lance-shaped leaf' },
  spiny:     { w: 128, h: 256, anchor: 'b', what: 'A thistle leaf: jagged lobes, each ending in a spine' },
  feather:   { w: 128, h: 256, anchor: 'b', what: 'A feathery leaf cut into fine threads (yarrow)' },
  sprouts:   { w: 384, h: 128, anchor: 'b', what: 'Single tree and shrub leaves on their stalks, six to the cell (oak, oval, triangle, round, toothed, narrow): a seedling\'s first leaves, one at a time' },
  // fronds: the rib runs left to right through the middle
  cycad:     { w: 1024, h: 256, anchor: 'l', what: 'A cycad frond: stiff narrow leaflets like a comb' },
  palm:      { w: 1024, h: 256, anchor: 'l', what: 'A palm frond: long leaflets that sweep toward the tip' },
  sprigs:    { w: 256, h: 128, anchor: 'b', what: 'Pine sprigs in rows like roof tiles, the bottom edge cut into sprig points (a low-poly pine\'s star tiers)' },
  fern:      { w: 1024, h: 320, anchor: 'l', what: 'A fern frond: leaflets on leaflets' },
  // grass tufts, for three crossed cards
  tuftShort:  { w: 384, h: 256, anchor: 'b', what: 'Grass tuft: short and thick' },
  shoots:     { w: 128, h: 192, anchor: 'b', what: 'A young grass: a few green blades, no seed heads and no dead ones' },
  tuftTall:   { w: 384, h: 448, anchor: 'b', what: 'Grass tuft: tall, arching' },
  tuftDry:    { w: 384, h: 448, anchor: 'b', what: 'Grass tuft: dry, some blades bent over' },
  tuftSeed:   { w: 384, h: 448, anchor: 'b', what: 'Grass tuft: gone to seed' },
  weed:       { w: 384, h: 192, anchor: 'b', what: 'A low weed: broad curly leaves from one root' },
  // (FLORA NEW 1: Mathwood's missing plants and the water plants. Added at the end, so every picture above keeps its own
  // seed and is painted exactly as before)
  tuftFeather: { w: 384, h: 448, anchor: 'b', what: 'Feather grass: a fountain of hair-fine blades and long silky awns, pale' },
  tuftBroad:  { w: 384, h: 448, anchor: 'b', what: 'Broad-blade grass: fewer wide flat blades that arch over, a few seed spikes' },
  tuftBunch:  { w: 384, h: 320, anchor: 'b', what: 'Bunchgrass: a dense round clump of fine blue-green blades, thin seed stalks above' },
  reed:       { w: 256, h: 512, anchor: 'b', what: 'Reeds: tall stems, each with long leaves standing off it to alternate sides and a soft purple-brown plume' },
  rush:       { w: 256, h: 384, anchor: 'b', what: 'Rushes: many straight round green stems, small brown flower tufts bursting from the side near the top' },
  dandelion:  { w: 128, h: 256, anchor: 'b', what: 'A dandelion leaf: long, cut into backward-pointing teeth' },
  strawberry: { w: 128, h: 128, anchor: 'b', what: 'A strawberry leaf: three toothed oval leaflets on a stalk, from above' },
  hosta:      { w: 256, h: 256, anchor: 'b', what: 'A hosta leaf: broad, heart-shaped at the foot, deep curving veins, on a long stalk' },
  lilypad:    { w: 256, h: 256, anchor: 'b', what: 'A water lily pad from above: round, a slit to the middle, fine veins from the middle, shiny' },
  willow:     { w: 256, h: 1024, anchor: 'b', what: 'Weeping willow: one long hanging strand from the top middle, parting into a few shoots, each set all along with narrow pointed hanging leaves (WILLOW: laid down a strand by the grower)' },
  heads2:     { w: 512, h: 192, anchor: 'b', what: 'More whole heads: a cattail\'s brown spike with its thin spike above (side); a dandelion clock (a ball of seeds on fine threads); a loose spike of hanging bells on short stalks with air between them, buds at its tip (a yucca\'s, an aloe\'s, a hosta\'s); a columbine from the front, its white cup inside its coloured star (the third colour), for the tiers where a head is a picture' },
  oakDense:  { w: 512, h: 512, anchor: 'c', what: 'The shaded inside of an oak\'s crown: a thick mass of small lobed oak leaves' },          // (last, so every older picture keeps its own random numbers)
  // (FLORA CONIFERS: the pines' tufts, the round-crowned tree's bough, the larch, cypress and sequoia, the snowberry's berries; at the end again)
  needles:   { w: 256, h: 512, anchor: 'b', what: 'One pine shoot from the side: a short brown shoot, its bud, and long needles in threes fanning up and out (ponderosa), for crossed cards along the shoot' },
  needlesShort: { w: 256, h: 512, anchor: 'b', what: 'One pine shoot from the side: short needles in pairs all along its end, a bottle brush (Scots pine, pinyon)' },
  leafBough: { w: 512, h: 512, anchor: 'b', what: 'A bough that forks and forks again, a fan of broad five-lobed leaves at every twig end (the round-crowned tree)' },
  larch:     { w: 256, h: 512, anchor: 'b', what: 'A larch twig hanging from the top middle with side twiglets angled down, all set with soft rosettes of short needles (laid down a strand by the grower)' },
  cypress:   { w: 512, h: 512, anchor: 'b', what: 'Italian cypress: fine cord-like scale sprays standing up in a narrow flame, dense, no berries' },
  sequoia:   { w: 512, h: 512, anchor: 'b', what: 'Giant sequoia: cord-like scale sprays in a rounded clump' },
  berries:   { w: 128, h: 128, anchor: 'c', what: 'A tight bunch of round berries on short stalks, lit balls with a dark eye (fruit: `flowers.fruit.cell`)' },
  // (FLORA DESERT: the desert plants from the Plant list; at the end again)
  chollaJoint: { w: 128, h: 256, anchor: 'b', what: 'A cholla joint from the side: a short fat sausage under a dense coat of pale crossing spines that stand out past its outline (for crossed cards along each joint)' },
  agave:     { w: 1024, h: 256, anchor: 'l', what: 'An agave leaf from foot to tip: broad and thick at the foot, tapering to a dark terminal spine, hooked brown teeth along both edges, the pale prints of its neighbours (a frond picture)' },
  broom:     { w: 256, h: 256, anchor: 'b', what: 'Rabbitbrush: a sheaf of upright felted grey-green twigs set with thread-thin leaves' },
  creosote:  { w: 256, h: 256, anchor: 'b', what: 'Creosote bush: thin grey zigzag twigs, small dark olive leaves in pairs bunched at their joints, much air between' },
  // (CHOLLA OCOTILLO: at the end again)
  ocotillo:  { w: 128, h: 1024, anchor: 'b', what: 'An ocotillo cane in leaf, foot at the top, tip at the bottom: dense bunches of small bright green leaves close along its whole length, on both sides, a little of the cane showing between (laid up a cane by the grower as a strand)' },
  // (FLORA PALMS: the palms and odd trees from the Plant list; at the end again)
  fanLeaf:   { w: 1024, h: 512, anchor: 'l', what: 'A fan palm leaf from foot to tip: a long toothed stalk, then a round fan of stiff pleated segments spreading from its top, their ends split and hung with fine threads (a frond picture)' },
  bananaLeaf: { w: 1024, h: 256, anchor: 'l', what: 'A banana leaf from foot to tip: a short stalk, then a huge smooth paddle with a pale midrib and fine side veins running out to the edge (a frond picture)' },
  bananaTorn: { w: 1024, h: 256, anchor: 'l', what: 'An old banana leaf: the same paddle torn by the wind into strips along its side veins, the strips hanging apart, the edges ragged and a little brown (a frond picture)' },
  bamboo:    { w: 256, h: 256, anchor: 'b', what: 'Bamboo: a thin twig forking from the foot, each twiglet ending in a fan of long narrow pointed leaves that droop' },
  tumble:    { w: 256, h: 256, anchor: 'c', what: 'Tumbleweed: a tangle of thin wiry stems curving every way, set with tiny spiny leaves, the sky showing through' },
  spikes:    { w: 256, h: 256, anchor: 'b', what: 'A burst of stiff narrow spiky leaves fanning out from one point at the bottom middle, each a pale-edged blade with a sharp dark tip (a Joshua tree\'s leaf ball, set round an arm\'s end as sprays)' },
  banana:    { w: 512, h: 256, anchor: 'b', what: 'A banana bunch from its stalk (left: tiers of green bananas curving up, the stalk at the bottom edge) and the purple bud on its stalk end (right: a long teardrop of overlapping bracts, one lifted); both drawn foot down, to hang from the stalk' },
  // (FLORA BROADLEAF 1: the broadleaf trees from the Plant list; at the end again)
  maple:     { w: 512, h: 512, anchor: 'c', what: 'Sugar maple: big five-lobed leaves with round bays and a few big teeth, on long stalks, in a clump on its twigs' },
  japMaple:  { w: 512, h: 512, anchor: 'c', what: 'Japanese maple: small seven-lobed star leaves cut nearly to the middle, finely toothed, in a lacy clump' },
  baobab:    { w: 512, h: 512, anchor: 'c', what: 'Baobab: hand-shaped leaves of five leaflets spread from a long stalk, a few in a clump' },
  olive:     { w: 512, h: 512, anchor: 'c', what: 'Olive: small narrow leaves in a clump, many turned to show their silvery undersides' },
  acacia:    { w: 512, h: 512, anchor: 'c', what: 'Umbrella acacia from above: thin twigs set with tiny feathery leaves twice divided, a lace with the sky through it' },
  moss:      { w: 256, h: 1024, anchor: 'b', what: 'Spanish moss: a tangle of thin curling grey threads hanging from the top middle, thinning to wisps (laid down a strand by the grower)' },
  // (FLORA BROADLEAF 2: the last five broadleaf trees from the Plant list; at the end again)
  gum:       { w: 512, h: 512, anchor: 'c', what: 'Eucalyptus: long narrow sickle-shaped leaves hanging straight down from thin drooping twigs, few to a twig, the sky between them' },
  peel:      { w: 128, h: 512, anchor: 'b', what: 'Peeling eucalyptus bark: long curling ribbons of shed bark hanging from the top middle, pale inside, brown outside (laid down a strand by the grower)' },
  fig:       { w: 512, h: 512, anchor: 'c', what: 'Banyan fig: big oval leathery leaves with a pale midrib, glossy, in a dense clump' },
  aerialRoots: { w: 128, h: 1024, anchor: 'b', what: 'A banyan\'s aerial roots: a bundle of thin cords hanging from the top middle, a few splitting, thinning to wisps at the bottom (laid down a strand by the grower)' },
  redbud:    { w: 512, h: 512, anchor: 'c', what: 'Redbud: round heart-shaped leaves on long stalks, a little pointed at the tip, in a clump on its twigs' },
  redbudBloom: { w: 256, h: 256, anchor: 'c', what: 'Redbud in flower: a bare dark twig crossing the picture, crowded all along with tight clusters of small pea-like flowers (blossom, in the flower\'s colours, the twig in the third)' },
  dogwoodBloom: { w: 256, h: 256, anchor: 'c', what: 'Dogwood in flower from above: open flowers of four broad notched bracts round a small green knob, spaced apart, facing up (blossom, in the flower\'s colours)' },
  panicle:   { w: 256, h: 256, anchor: 'c', what: 'Jacaranda in flower: loose cone-shaped clusters of small trumpet flowers on thin stalks, the sky between (blossom, in the flower\'s colours)' },
  jacaranda: { w: 512, h: 512, anchor: 'c', what: 'Jacaranda: fern-like leaves twice divided into many tiny leaflets, from the side, spreading from thin twigs, airy' },
  pods:      { w: 128, h: 128, anchor: 'c', what: 'A bunch of flat seed pods hanging from one point (a redbud\'s, as fruit: `flowers.fruit.cell`)' },
  // (FLORA SHRUBS: the shrubs from the Plant list share the library's pictures where they can, tinted; only these two are new, small, at the end again)
  holly:     { w: 256, h: 256, anchor: 'c', what: 'Holly: glossy oval leaves with wavy edges set with sharp spines, crowded in a clump' },
  box:       { w: 256, h: 256, anchor: 'c', what: 'Boxwood: a tight carpet of tiny round glossy leaves, no sky between (a clipped surface)' },
  heads3:    { w: 384, h: 256, anchor: 'b', what: 'More whole heads from the side, for crossed cards: a lilac\'s cone of tiny four-petal florets; a hydrangea\'s dome of four-petal florets (top) over a rhododendron\'s round truss of trumpets (bottom); a heather\'s spike of tiny bells up a leafy shoot' },
  // (FLORA SHRUBS FIX: at the end again)
  lavSpikes: { w: 256, h: 256, anchor: 'b', what: 'Lavender in flower: a sheaf of thin upright stalks from the bottom middle, each ending in a slim spike of small florets in rings, the rings apart low on the spike (blossom, in the flower\'s colours, the stalks in the third)' },
  // (FLORA GROUND: the atlas's second page. Every picture from here on goes on it when the whole library is packed; see
  // PAGE_ONE_LAST below)
  foxtail:   { w: 256, h: 512, anchor: 'b', what: 'A bristlecone pine shoot from the side: two long dense bottle-brushes of short dark needles in fives clasping the twig all along, flecked with pale resin (a foxtail)' },
  araucaria: { w: 128, h: 256, anchor: 'b', what: 'A monkey puzzle shoot from the side: a thick rope densely set with overlapping stiff triangular leaves pointing forward, their sharp tips standing out past its outline (for crossed cards along each branch)' },
  yew:       { w: 512, h: 512, anchor: 'c', what: 'Yew: flat sprays of soft dark needles set in two rows along green twigs, glossy above, paler beneath, the sky between the sprays' },
  pampas:    { w: 128, h: 512, anchor: 'b', what: 'Pampas grass: a bundle of long narrow blades from the bottom middle, rising and fanning a little, each with a pale midrib (laid up from the crown as a leaf and bent over)' },
  fescue:    { w: 128, h: 256, anchor: 'b', what: 'Blue fescue: a narrow fan of hair-fine stiff blades from the bottom middle, each a little curved (cards set all round a point make the pincushion)' },
  heads4:    { w: 256, h: 256, anchor: 'b', what: 'More whole heads from the side, for crossed cards: a pampas plume, a tall soft feather of silky florets on its stalk (left half); a blue fescue\'s slim seed panicle of tan spikelets (third quarter); a clover head, a round ball of tiny pea florets (top of the last quarter)' },
  papyrus:   { w: 256, h: 256, anchor: 'b', what: 'A papyrus head from the side: hundreds of fine green threads bursting from one point a third of the way up, each ending in a tiny fork of bracts, the lower ones drooping (a round mop; crossed cards on the stalk\'s tip)' },
  clover:    { w: 128, h: 128, anchor: 'b', what: 'A white clover leaf from above: three round leaflets on a short stalk, each with a pale chevron' },
  ivyMat:    { w: 256, h: 256, anchor: 'c', what: 'Ivy on the ground from above: thin runners crossing, glossy lobed leaves overlapping all along them, each turned its own way (cards laid flat make the carpet)' },
  ivy:       { w: 128, h: 128, anchor: 'b', what: 'An ivy leaf: dark, glossy, three to five pointed lobes, pale veins from the stalk, on its stalk at the bottom middle' },
  // (FLORA FLOWERS 2: the ten flowers from the Plant list, on the second page)
  heads5:    { w: 640, h: 256, anchor: 'b', what: 'Flower heads and petals, for the flowers of FLORA FLOWERS 2 (HEADS5 says where each is): a foxglove\'s long tube and a bluebell\'s slim bell from the side, hanging; a bleeding heart\'s locket; a lily\'s trumpet from the side; a fireweed\'s spike; a tiger lily from above (a ball of curled-back spotted petals) and from the side, hanging; an iris from above; a cosmos flower from above; a spotted lily petal; an iris fall' },
  cutLeaf:   { w: 128, h: 128, anchor: 'b', what: 'A buttercup leaf from above: cut deep into three to five lobes, each lobe cut again and toothed, on its stalk at the bottom middle' },
  threadLeaf: { w: 128, h: 128, anchor: 'b', what: 'A leaf cut into threads (a cosmos\'s): a thin midrib with fine thread-like lobes in pairs, each lobe forked again (FLORA FLOWERS 2).' },
  // (FLORA JUNGLE: the water and jungle plants, on the second page too)
  lotusLeaf:   { w: 256, h: 256, anchor: 'c', what: 'A lotus leaf from above: round with no slit, a wavy rim, veins out from a pale middle forking toward the rim, blue-green with a waxy bloom (laid across a bowl on its stalk\'s tip)' },
  duckweed:    { w: 256, h: 256, anchor: 'c', what: 'Duckweed from above: a patch of tiny round floating fronds in twos and threes, packed close, its edge ragged with water between the last ones (cards laid on the water make the skin)' },
  hyacinthLeaf: { w: 128, h: 256, anchor: 'b', what: 'A water hyacinth leaf: a short stalk swollen into a pale spongy float, a neck, then a round glossy blade with fine curved veins' },
  monstera:    { w: 512, h: 256, anchor: 'l', what: 'A monstera leaf, foot to tip along the middle (a frond picture): a short piece of stalk, a big glossy heart-shaped blade cut by deep slits from the edge and rows of holes beside the midrib' },
  monsteraYoung: { w: 512, h: 256, anchor: 'l', what: 'A young monstera leaf (a frond picture): a whole glossy heart, no slits or holes yet' },
  elephantEar: { w: 512, h: 256, anchor: 'l', what: 'An elephant ear (taro) leaf, foot to tip (a frond picture): a short piece of stalk in the notch between two round lobes, a huge matte arrow-heart blade with pale veins, the tip a long point' },
  paddle:      { w: 512, h: 128, anchor: 'l', what: 'A bird of paradise leaf (a frond picture): a stiff grey-green oblong paddle with a pale yellow midrib, fine side veins, a few small tears at the edge' },
  bromeliad:   { w: 128, h: 256, anchor: 'b', what: 'A bromeliad leaf from its foot: a stiff strap with a pointed tip, the foot in the third colour (red at the heart of the vase), faint pale bands across it' },
  heads6:      { w: 512, h: 512, anchor: 'b', what: 'More whole heads from the side, for crossed cards: a heliconia\'s chain of boat-shaped bracts on a zigzag stalk, red with yellow tips and green edges, biggest at the foot (left half, the whole height); a water hyacinth\'s spike of lilac flowers, each with a purple and yellow eye on its top petal (top of the right half)' },
  // (FLORA CROPS: the eight crops, on the second page too)
  wheat:       { w: 256, h: 512, anchor: 'b', what: 'A clump of wheat from the side, for crossed cards: straight stalks standing close, long narrow blades arching off their lower half, and a bearded ear on top of each, two rows of plump spikelets with long fine awns (the ears in the third colour, so they ripen gold apart from the stalks)' },
  cerealYoung: { w: 128, h: 256, anchor: 'b', what: 'A young cereal (wheat, rice) from the side: a few broad soft blades from one point, the outer ones arching over' },
  stubble:     { w: 256, h: 128, anchor: 'b', what: 'Stubble after the harvest, for crossed cards: short cut straw stalks standing in a tuft, a few broken over, loose straw lying at their feet' },
  rice:        { w: 256, h: 512, anchor: 'b', what: 'A clump (hill) of rice from the side: a dense fountain of long fine blades arching out, and slim stalks whose loose panicles hook over and hang, strung with small grains (the grains in the third colour)' },
  cornBits:    { w: 256, h: 256, anchor: 'b', what: 'Corn\'s parts, for crossed cards (a recipe\'s sub picks one): the tassel, a stiff spike with a dozen side branches hung with pale florets (left half); an ear\'s silk spilling from the husk tip (top right)' },
  pumpkinLeaf: { w: 256, h: 512, anchor: 'b', what: 'A pumpkin leaf from above on its long hollow stalk (the stalk the lower part of the picture, so one bent card is stalk and blade): a broad heart with five shallow pointed lobes and a toothed edge, veins out into each lobe with silvery flecks along them, rough with tiny hairs' },
  cottonLeaf:  { w: 128, h: 128, anchor: 'b', what: 'A cotton leaf from above on its stalk: a hand of three to five pointed lobes cut half way in, smooth, veins out into each lobe' },
  cabbageLeaf: { w: 256, h: 256, anchor: 'b', what: 'A cabbage leaf from above: broad and round, a waved edge, waxy, a thick pale midrib widening to its foot and pale veins forking from it' },
  carrotLeaf:  { w: 128, h: 256, anchor: 'b', what: 'A carrot leaf from the side: a long bare stalk, then a triangular blade cut three times over into fine narrow segments, a fine fern' },
  tomatoLeaf:  { w: 256, h: 256, anchor: 'b', what: 'A tomato leaf: a stalk with three pairs of big cut and toothed leaflets, small ones between, one at the tip' },
  tomatoTruss: { w: 128, h: 128, anchor: 'c', what: 'A tomato truss: a zigzag stalk hung with five round fruits, each with a green star of a calyx on top (the fruit in the fruit colours, the calyx and stalk in the third)' },
  cottonBoll:  { w: 128, h: 128, anchor: 'c', what: 'Cotton bolls on a twig, each burst open into three or four fat locks of white fluff held in the brown pointed husk (the fluff in the fruit colours, the husks in the third)' },
  // (FLORA VINES: the five vines from the Plant list, on the second page too)
  grapeLeaf:   { w: 256, h: 256, anchor: 'b', what: 'A grape leaf: big and roundish, three main lobes and two small ones with shallow bays, a deep heart notch at the stalk, coarse teeth all round, five pale veins from its foot' },
  wisteriaLeaf: { w: 128, h: 256, anchor: 'b', what: 'A wisteria leaf: a long midrib with narrow pointed leaflets in pairs and one at its tip, a little drooping (feathery)' },
  heartLeaf:   { w: 128, h: 128, anchor: 'b', what: 'A heart-shaped leaf: broad, pointed tip, a deep notch at its foot, curved veins (a morning glory\'s; bigger and darker, a liana\'s)' },
  heads7:      { w: 512, h: 512, anchor: 'b', what: 'More whole heads, for crossed cards: a wisteria\'s chain of pea flowers, palest and most open at its foot, buds at its tip (left quarter, the whole height); a grape bunch, a cone of round berries widest at its foot (second quarter, bottom); both stand on their stalk at the bottom middle, to be carried hanging' },
  // (FLORA FANTASY 1)
  glowFern:    { w: 1024, h: 120, anchor: 'l', what: 'A glow fern frond (painted squashed to a low strip, so it packs after every other picture and moves none; the card stretches it back): widest at its foot and narrowing to a long tip, its side branches sweeping forward, rounded leaflets; pale ribs and veins and pale tips (where it glows), two rows of round spore dots under each leaflet (the dots in the third colour)' },
  // (FLORA NEAR 2: the white-topped trumpet pitcher's veins; low, so it packs after every other picture and moves none)
  pitcherVeins: { w: 256, h: 112, anchor: 'c', what: 'A trumpet pitcher\'s veins (painted in the third colour on the plain skin of the two): fine dark lines up the tube, wavering, branching and joining into a net, laid once round the white top of a white-topped trumpet and across its hood' },
};
export const CELL_NAMES = Object.keys(CELLS);
// where each head sits in the `heads2` cell, as shares of it: [left, right, top, bottom] (its stalk at the bottom middle)
// where each head sits in the `heads3` cell (FLORA SHRUBS), as HEADS2's
export const HEADS3 = { thyrse: [0, 1 / 3, 0, 1], mophead: [1 / 3, 2 / 3, 0, 0.5], truss: [1 / 3, 2 / 3, 0.5, 1], heathSpike: [2 / 3, 1, 0, 1] };
// where each head sits in the `heads4` cell (FLORA GROUND), as HEADS2's
// where each picture sits in the `heads5` cell (FLORA FLOWERS 2), as HEADS2's. Bells hang: their stalk at the top middle,
// their mouth at the bottom. A petal's foot is at its bottom middle. Faces from above are centred.
export const HEADS5 = { tube: [0, 1 / 10, 0, 0.5], bellNarrow: [1 / 10, 2 / 10, 0, 0.5], locket: [0, 1 / 10, 0.5, 1], trumpetSide: [1 / 10, 2 / 10, 0.5, 1], fireSpike: [2 / 10, 3 / 10, 0, 1],
  turkTop: [3 / 10, 5 / 10, 0, 0.5], irisTop: [3 / 10, 5 / 10, 0.5, 1], cosmosTop: [5 / 10, 7 / 10, 0.5, 1], spotted: [5 / 10, 6 / 10, 0, 0.5], fall: [6 / 10, 7 / 10, 0, 0.5], susanTop: [8 / 10, 1, 0, 0.5], turkSide: [8 / 10, 1, 0.5, 1] };          // (turkSide: FLORA FLOWERS 2 FIX, a tiger lily hanging, from the side)
export const HEADS4 = { plume: [0, 0.5, 0, 1], panicle: [0.5, 0.75, 0, 1], cloverHead: [0.75, 1, 0, 0.25] };
// where each head sits in the `heads6` cell (FLORA JUNGLE), as HEADS2's
export const HEADS6 = { lobster: [0, 0.5, 0, 1], hyaSpike: [0.5, 1, 0, 0.5] };
// where each head sits in the `heads7` cell (FLORA VINES), as HEADS2's (painted hanging and turned over, so each stands on its stalk at the bottom middle)
export const HEADS7 = { wisteria: [0, 0.25, 0, 1], grapes: [0.25, 0.5, 0, 0.6] };          // (FLORA VINES FIX: the bunch is the cell's lower part, as it is painted; it read [0.4, 1], so only the bunch's lowest berries showed, far below their stalk)
export const HEADS2 = { cattail: [0, 64 / 512, 0, 1], clock: [64 / 512, 224 / 512, 16 / 192, 176 / 192], columbineTop: [224 / 512, 384 / 512, 16 / 192, 176 / 192], raceme: [384 / 512, 1, 0, 1] };
// the columns of the `sprouts` cell, left to right (a leaf's `sub` picks one)
export const SPROUT_SHAPES = ['oak', 'oval', 'delta', 'round', 'tooth', 'narrow'];          // (narrow: a willow's, WILLOW)
const SIZES = [[1024, 1024], [2048, 1024], [2048, 2048], [4096, 2048], [4096, 4096]];
// THE SECOND PAGE (FLORA GROUND). The first page holds every picture up to and including PAGE_ONE_LAST, laid out
// exactly as it was when it filled; the pictures after it go on a second page of their own, as small as they need, only
// when the pictures asked for do not all fit on one. A game or a lab that asks for a few plants still gets one page (and
// a shader with one picture in it), whichever pictures they are. A second-page picture's corners have 1 added to their
// across number (u from 1 to 2), so the plant's arrays say which page each card is on and one material draws both.
export const PAGE_ONE_LAST = 'lavSpikes';
// Pack the named pictures (all of them if none are named) into the smallest atlas that holds them, on one page if they
// fit, else on two (above). `scale` 1 is full size; 0.5 halves every picture (a quarter of the memory).
//   -> { width, height, scale, names, px, uv, next }: names and px are the first page's ({ name: { x, y, w, h } });
//   uv every picture's corners, [u0, v0, u1, v1] (v grows down the picture; u + 1 on the second page); next: the second
//   page ({ width, height, scale, names, px, uv } with its own uv from 0 to 1) or null
export function packCells(names = CELL_NAMES, scale = 1) {
  const list = [...new Set(names)].map((n) => { if (!CELLS[n]) throw new Error('Flora: no leaf picture called "' + n + '"'); return n; });
  const last = CELL_NAMES.indexOf(PAGE_ONE_LAST), one = list.filter((n) => CELL_NAMES.indexOf(n) <= last), two = list.filter((n) => CELL_NAMES.indexOf(n) > last);
  const alone = (p) => { delete p.grid; p.next = null; return p; };
  if (!two.length) { const p = packPage(one, scale); if (!p) throw new Error('Flora: too many leaf pictures for one atlas'); return alone(p); }
  const first = packPage(one, scale);
  if (!first || !first.grid) { const p = packPage(list, scale); if (p) return alone(p); }          // (all on one page, as before)
  if (!first) throw new Error('Flora: too many leaf pictures for one atlas');
  const second = packPage(two, scale); if (!second) throw new Error('Flora: too many leaf pictures for two atlas pages');
  delete first.grid; delete second.grid;
  const uv = { ...first.uv }; for (const n of second.names) { const q = second.uv[n]; uv[n] = [q[0] + 1, q[1], q[2] + 1, q[3]]; }
  return { width: first.width, height: first.height, scale, names: first.names, px: first.px, uv, next: second };
}
// one page: tallest first, each into the first shelf with room; null if they do not fit the largest size
function packPage(names, scale) {
  const list = [...names].sort((a, b) => CELLS[b].h - CELLS[a].h || CELLS[b].w - CELLS[a].w || (a < b ? -1 : 1));
  for (const [W, H] of SIZES) {
    const shelves = [], at = {}; let top = 0, ok = true;
    for (const n of list) {
      const c = CELLS[n];
      let s = shelves.find((q) => q.h >= c.h && q.x + c.w <= W);
      if (!s && top + c.h > H) {          // (no room for another shelf: under a shorter picture in a tall shelf, if one leaves the room; FLORA GROW)
        const slot = Object.values(at).find((q) => !q.under && q.w >= c.w && q.shelf.h - (Math.ceil(q.h / 64) * 64) >= c.h);
        if (slot) { slot.under = true; at[n] = { x: slot.x, y: slot.y + Math.ceil(slot.h / 64) * 64, w: c.w, h: c.h, shelf: { h: 0 } }; continue; }
      }
      if (!s) { s = { y: top, h: c.h, x: 0 }; top += c.h; if (top > H || c.w > W) { ok = false; break; } shelves.push(s); }
      at[n] = { x: s.x, y: s.y, w: c.w, h: c.h, shelf: s }; s.x += c.w;
    }
    if (!ok) continue;
    const px = {}, uv = {}, w = Math.round(W * scale), h = Math.round(H * scale), inset = 1.5;
    for (const n of list) {
      const c = at[n], q = px[n] = { x: Math.round(c.x * scale), y: Math.round(c.y * scale), w: Math.round(c.w * scale), h: Math.round(c.h * scale) };
      uv[n] = [(q.x + inset) / w, (q.y + inset) / h, (q.x + q.w - inset) / w, (q.y + q.h - inset) / h];
    }
    return { width: w, height: h, scale, names: list, px, uv };
  }
  // (FLORA BROADLEAF 2: every picture at once, the lab's whole atlas, no longer fits in shelves: then each picture, the
  // biggest first, goes into the first free place on a 64-pixel grid of the largest size, top to bottom, left to right.
  // Only an atlas the shelves cannot hold is packed so, so every smaller atlas, a game's, is laid out as before)
  { const [W, H] = SIZES[SIZES.length - 1], G = 64, gw = W / G, gh = H / G, occ = new Uint8Array(gw * gh), at = {};
    const byArea = [...list].sort((a, b) => CELLS[b].w * CELLS[b].h - CELLS[a].w * CELLS[a].h || CELLS[b].h - CELLS[a].h || (a < b ? -1 : 1));
    let ok = true;
    for (const n of byArea) {
      const w = Math.ceil(CELLS[n].w / G), h = Math.ceil(CELLS[n].h / G); let done = false;
      for (let y = 0; y <= gh - h && !done; y++) for (let x = 0; x <= gw - w && !done; x++) {
        let free = true; for (let j = 0; j < h && free; j++) for (let i = 0; i < w; i++) if (occ[(y + j) * gw + x + i]) { free = false; break; }
        if (free) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) occ[(y + j) * gw + x + i] = 1; at[n] = { x: x * G, y: y * G }; done = true; }
      }
      if (!done) { ok = false; break; }
    }
    if (ok) {
      const px = {}, uv = {}, w = Math.round(W * scale), h = Math.round(H * scale), inset = 1.5;
      for (const n of list) {
        const q = px[n] = { x: Math.round(at[n].x * scale), y: Math.round(at[n].y * scale), w: Math.round(CELLS[n].w * scale), h: Math.round(CELLS[n].h * scale) };
        uv[n] = [(q.x + inset) / w, (q.y + inset) / h, (q.x + q.w - inset) / w, (q.y + q.h - inset) / h];
      }
      return { width: w, height: h, scale, names: list, px, uv, grid: true };          // (grid: the page is as full as the shelves allow)
    }
  }
  return null;
}
// THE BARK: its own picture, strips side by side, each 128 wide, repeating top to bottom and round the trunk.
// (FLORA DESERT: room for sixteen strips, so new barks can be added at the end; the first eight are where they always were,
// and every strip keeps its own size, so every older bark draws exactly as before. The shaders divide by BARK_SLOTS.)
export const BARK_SLOTS = 16;
export const BARK = { w: 128 * BARK_SLOTS, h: 1024, strip: 128 };
// (FLORA BARK 2) A KIND'S OWN FINER STRIP: twice the detail of the shared sheet's (256 x 2048 for the same stretch of
// bark), in a sheet of its own that is only painted and sent to the graphics card from Normal up (paint.js paintBarkFine).
// slots: the strips in it; of: which kinds (recipe ids) draw their trunk's bark from which, in place of their shared strip.
// (the oak's, then the beech's: smooth grey skin with its healed branch scars)
// warm: how warm a strip's furrows are drawn and how grey its ridge tops (the oak's, as in the photographs)
// (FLORA BARK 3: the ponderosa's (plates like jigsaw pieces) and the cottonwood's (corky ridges in long diamonds); only
// the ponderosa takes the ponderosa's: the Scots pine's and the other pines' bark is not like it)
export const BARK_FINE = { strip: 256, h: 2048, slots: ['oak', 'beech', 'ponderosa', 'cottonwood'], of: { oak: 0, beech: 1, ponderosa: 2, cottonwood: 3 }, warm: [1, 0, 0, 1] };
export const BARKS = ['oak', 'plates', 'birch', 'fibre', 'rings', 'scales', 'stem', 'cactus', 'pad', 'cholla', 'barrel', 'smooth', 'gum', 'cap', 'moss', 'flesh'];
export const BARK_WHAT = {
  oak: 'Oak: long ridges and deep furrows', plates: 'Pine: big flat plates with dark cracks', birch: 'Birch and aspen: pale, with dark marks',
  fibre: 'Stringy bark (juniper, cedar, tree fern)', rings: 'Palm: rings where old fronds fell', scales: 'Cycad: diamond-shaped leaf bases',
  stem: 'A green jointed stem (horsetail, bamboo)', cactus: 'Cactus skin: one rib, with its spines',
  pad: 'A prickly pear pad: smooth skin with tufted spine spots in a diamond grid', cholla: 'Cholla: skin hidden under a dense coat of crossing pale spines', barrel: 'Barrel cactus: one rib, with long hooked spines that reach across to the next',
  smooth: 'Smooth thin bark, faintly mottled, with soft creases across it (beech, baobab)',
  gum: 'Gum bark: smooth and pale, shedding in long patches and strips that leave grey, cream and tan in streaks up the trunk (eucalyptus)',
  cap: 'A mushroom cap\'s skin: smooth, faintly streaked out from the middle, with raised round flecks in the second colour (a fly agaric\'s white spots; give both colours alike for a plain cap)',
  moss: 'Moss: a close fuzz of tiny shoot tips, lighter and darker in patches, with a few brighter tufts',
  flesh: 'A mushroom\'s flesh: smooth and plain, fine faint lines along it (a stalk\'s fibres; round a cap, the grooves out from its middle), soft patches toward the second colour',
};
// how much bark, in metres, one strip's width covers round a trunk (a thick trunk wraps the strip round more than once)
export const BARK_SPAN = { oak: 0.75, plates: 0.95, birch: 0.6, fibre: 0.4, rings: 9, scales: 0.5, stem: 9, cactus: 9, pad: 0.12, cholla: 0.14, barrel: 9, smooth: 1.1, gum: 1.4, cap: 0.07, moss: 0.09, flesh: 0.4 };
// (FLORA BARK 4) THE ROUGH BARKS BOLD: the size, in metres round per strip, a rough furrowed bark is laid at on a trunk
// above its flare, and so (grow.js barkLay: a limb starts at its parent's size) on its limbs as well. The game's maker,
// shown an oak's limbs before and after FLORA BARK 3: "I think the coarse looks good. But I'd also want it the same on the
// trunk and the limbs." The oak's limbs had 0.60 m a strip at their foot before edc5dd4f (rigs/flora-bark4/limbsize.mjs),
// so the oak's bark is drawn at that on trunk and limbs alike; the pines' plates and the stringy barks by the same share of
// their BARK_SPAN (0.8). Until now a trunk took its wraps from its girth round the flare at its very foot, which made the
// bark above the flare about half this size (the oak 0.34 m). A recipe's wood.bold sets its own size. Smooth and marked
// barks (beech, birch, gum, palms, cacti) keep their sizes (BARK_SPAN, from the girth round the flare).
export const BARK_BOLD = { oak: 0.6, plates: 0.76, fibre: 0.32 };           // (a trunk thinner than its BARK_BOLD_GIRTH round steps down, smoothly, by the square root of its share of it, so a small tree keeps
// enough marks round it: three plates to a strip, a dogwood's or an apple's trunk wore a pine's plates three round it; an oak
// strip's seven furrows read as bark even once round a thin trunk)
export const BARK_BOLD_GIRTH = { plates: 2 };
// (FLORA BARK 4) NO LEVEL ROWS: round a stem the strip repeats side by side, so the same marks sat at the same height all
// the way round. On these barks (Normal and Gaming) each copy round a stem is read slid up or down by its own amount, the
// joins between copies hidden where the lower of the two barks gives way to the higher (in a furrow). To know its
// neighbours round the stem, the shader is told how many copies there are: a tube's u carries BARK_WRAP_U times that
// count on top of its strip's place (flora.js VERT takes it off again, so every other use of u is as before). The rings
// of the palms, the joints of a stem and the cacti's ribs are rows by nature and are left alone.
export const BARK_STAGGER = ['oak', 'plates', 'birch', 'fibre', 'smooth', 'gum'], BARK_WRAP_U = 256;
// (FLORA BARK 3) how many times taller than wide a strip is laid up a stem: 1, true to the picture, unless a picture
// was painted to be seen stretched (grow.js barkLay; a recipe's wood.tall sets its own)
// The palms' rings were set by eye when they were drawn 1.4 to 2.4 times tall (the date palm most): laid true their rings
// came half as far apart, which read as a finer, busier trunk, so they keep about the spacing the game's maker has seen.
// The gum's shed patches likewise (eucalyptus 1.8 on main): true to the strip they were short busy blotches, where the
// long hanging strips of the photographs (reference/flora/bark/gum) were nearer.
export const BARK_TALL = { rings: 1.8, gum: 1.8 };
// (FLORA BARK) from how many metres round a stem a strip shows its full relief: on a thinner stem (where the strip is
// squeezed round it) the relief fades to none at a third of that, so a twig carries no trunk's furrows. (FLORA BARK 3: a
// limb's bark is now laid at its parent's size where it leaves it, finer than before, so the tree barks' sizes halved
// (oak 0.3 was, plates 0.35, birch 0.25, fibre 0.15, smooth 0.3, gum 0.4): a limb keeps its relief, a twig still has none)
export const BARK_FULL = { oak: 0.15, plates: 0.175, birch: 0.125, fibre: 0.075, rings: 0.4, scales: 0.2, stem: 0.1, cactus: 0.06, pad: 0.06, cholla: 0.06, barrel: 0.06, smooth: 0.15, gum: 0.2, cap: 0.03, moss: 0.04, flesh: 0.1 };
export function barkIndex(name) { const i = BARKS.indexOf(name); if (i < 0) throw new Error('Flora: no bark called "' + name + '"'); return i; }
