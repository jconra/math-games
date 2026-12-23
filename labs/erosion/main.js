// THE EROSION LAB (a shared tool, not part of either game): land made in nine stages, each with its own sliders and
// its own on/off, run in order on the graphics card with the land drawn as it changes.
//   1 Big shapes   2 Rock layers   3 Rivers (coarse to fine)   4 Raindrops   5 Weathering (thin rock wears, frost,
//   cauliflower billows)   6 Crumble (talus fans, boulders)   7 Lakes   8 Colour   9 Light
// A slider re-runs from its own stage on (what came before is kept). Views as in the reference pictures' toolbar:
// Shaded, Albedo, Height, Slope, Rivers, Light; "Before" shows the land as stage 1 made it.
// The camera (orbit.js): orbit by default (drag turns round a point, wheel or pinch zooms, right-drag or two fingers
// slide, double-click a spot to orbit it), or fly (WASD, Space up, C down, Shift faster, drag to look).
import { makeGPU } from './gpu.js';
import { makePipeline, STAGES } from './pipeline.js?v=22';
import { makeView, VIEWS, perspective, lookDir, mul, invert } from './view.js?v=65';
import { makeMenus } from './windows.js?v=2';
import { makeCamera } from './orbit.js?v=2';
import { loadRatings, saveRatings, rate, starsOf, sorted, ratingsText, learned, pickLiked, vary, keepFresh, HANDFUL } from './ratings.js?v=1';
import { DEFAULTS, PRESETS, settingsFor, merge, asSaved, FLORA_HEIGHT } from './presets.js?v=27';
import { bakeLand } from './bake.js?v=2';
import { packLand } from './landfile.js?v=2';

const Q = new URLSearchParams(location.search);
const phone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, preserveDrawingBuffer: !!navigator.webdriver, powerPreference: 'high-performance' });
if (!gl) throw new Error('This browser has no WebGL2, which the Erosion Lab needs.');
const G = makeGPU(gl), PL = makePipeline(G), VW = makeView(G);

// ---- settings: a start (?start=), the size for a phone smaller ----
let startId = Q.get('start') || 'red-canyons-2';
let S = settingsFor(startId);
// (Random land and its slide show: reframe the next finished land; a new one every slideSecs while the show is on)
let reframeNext = false, slideshow = false, slideTimer = 0, slideSecs = 8;
if (phone) { S.res = 512; S.crumble.most = 15000; }
if (Q.get('res')) S.res = +Q.get('res');
const get = (k) => k.split('.').reduce((o, p) => o[p], S);
const set = (k, v) => { const ps = k.split('.'), last = ps.pop(); ps.reduce((o, p) => o[p], S)[last] = v; };

// ---- the windows' controls: [key, label, min, max, step, stage, explanation, format] ----
const pct = (v) => Math.round(v * 100) + '%', m = (v) => Math.round(v) + ' m', deg = (v) => Math.round(v) + '°', x2 = (v) => (+v).toFixed(2), x1 = (v) => (+v).toFixed(1);
const km = (v) => (v / 1000).toFixed(1) + ' km';
const WIN = {
  size: { label: 'Size', items: [
    ['res', 'Cells across', [256, 512, 1024, 2048], null, null, 1, 'How many cells the land is made of, each way. More: finer detail, slower.'],
    ['world', 'Land across', 2000, 20000, 500, 1, 'How wide the land is.', km],
    ['height', 'Highest ground', 100, 2000, 25, 1, 'How tall the big shapes reach.', m],
  ] },
  shapes: { label: 'Big shapes', stage: 1, on: 'shapes.on', items: [
    ['shapes.seed', 'Seed', 'seed', null, null, 1, 'A different seed: different land, the same kind.'],
    ['shapes.scale', 'Feature size', 300, 12000, 100, 1, 'How far apart the big hills and hollows are.', km],
    ['shapes.rough', 'Roughness', 0.25, 0.75, 0.01, 1, 'How much the smaller bumps count against the big ones.', x2],
    ['shapes.detail', 'Fine detail', 0.3, 1, 0.05, 1, 'How fine the noise goes (all the way: down to two cells).', pct],
    ['shapes.ridge', 'Ridges', 0, 1, 0.01, 1, 'Rounded hills (none) to sharp ridged mountains (all).', pct],
    ['shapes.warp', 'Swirl', 0, 2, 0.05, 1, 'Pushes the shapes sideways so they twist and wander.', x2],
    ['shapes.plateau', 'Plateau', 0, 1, 0.01, 1, 'Pulls the land onto flat levels with steep steps between (mesas).', pct],
    ['shapes.levels', 'Levels', [1, 2, 3, 4, 6], null, null, 1, 'How many flat levels.'],
    ['shapes.high', 'High ground', -0.5, 0.5, 0.01, 1, 'Moves where the steps fall: more or less of the land up on the plateau.', x2],
    ['shapes.steep', 'Step steepness', 0, 1, 0.01, 1, 'How sharp the steps between levels are.', pct],
    ['shapes.bumps', 'Cap bumps', 0, 30, 0.5, 1, 'Rounded bumps on the flat levels, like weathered cap rock.', m],
    ['shapes.bumpSize', 'Bump size', 10, 400, 5, 1, 'How wide the bumps are.', m],
    ['shapes.outlets', 'Outlets', [0, 1, 2, 3, 4, 6, 8], null, null, 1, 'Notches down to the floor at the map\'s edge where the water leaves: the rivers cut canyons back from them into the high ground.'],
    ['shapes.floor', 'Outlet floor', 0, 0.6, 0.01, 1, 'How low the outlets go (a share of the highest ground).', pct],
    ['shapes.forms', 'Scattered forms', 'toggle', null, null, 1, 'Instead of the noise\'s hills: separate standing forms of unequal size on an open floor, their tops at one height (buttes, mesas, clusters of pillars).'],
    ['shapes.formSize', 'Biggest form', 30, 3000, 10, 1, 'How wide the biggest forms are (most are much smaller).', m],
    ['shapes.formCount', 'How many forms', 0, 1, 0.01, 1, 'How many of the places that could hold a form do.', pct],
    ['shapes.formSpread', 'Sizes differ', 0, 1, 0.01, 1, 'How unequal the forms\' sizes are (more: a few big ones, many small).', pct],
    ['shapes.formSpires', 'Spires', 0, 1, 0.01, 1, 'How many small spires stand among the forms.', pct],
    ['shapes.formFloor', 'Floor height', 0, 0.6, 0.01, 1, 'How high the floor between the forms is (a share of the highest ground).', pct],
    ['shapes.formStand', 'Forms by width', 'toggle', null, null, 1, 'On: a form stands no taller than its width allows (the next slider), none is thinner than four cells, and thin spires stand up instead of sinking into pits. Off: every form, however thin, rises to the full height, as before (Buttes was tuned that way).'],
    ['shapes.formInside', 'Forms clear of the edge', 'toggle', null, null, 1, 'With "Forms by width": a form that would reach the map\'s edge is left out, so the edge never cuts through a butte.'],
    ['shapes.formSkirt', 'Skirt height', 0, 0.8, 0.01, 1, 'With "Forms by width": each form stands on a skirt sloping away from the foot of its wall, this share of the form\'s own height, at the angle fallen rock lies at (Crumble: "Scree stands"). 0%: sheer to the floor. For a hard cliff over a soft slope, as a real butte, set Rock: "Cap starts at" to the skirts\' top.', pct],
    ['shapes.formLedge', 'Ledges', 0, 0.6, 0.01, 1, 'With "Forms by width": a step part-way up one side of each form, this share of the form\'s width (0%: none): a shoulder where plants can stand, and tops at mixed heights.', pct],
    ['shapes.formTiers', 'Tiers of cliff', [1, 2, 3, 4], null, null, 1, 'With "Forms by width": how many cliffs each form steps down in, one above another with a ledge between, the base broad and the top narrow. 1: one sheer wall. "Ledges" sets how wide each step is.'],
    ['shapes.formHeights', 'Heights differ', 0, 1, 0.01, 1, 'With "Forms by width": how unequal the forms\' heights are. 0%: every form reaches the height its width allows.', pct],
    ['shapes.formBlock', 'Breaks into blocks', 0, 60, 1, 1, 'With "Forms by width": the forms break along straight joints into blocks this many metres across: an outline with flat sides and corners instead of a round drum, ledges stepped block by block, a broken top. 0: off. A block needs to be several cells across to show.', (v) => v > 0 ? Math.round(v) + ' m' : 'off'],
    ['shapes.formBroken', 'Broken top', 0, 0.3, 0.01, 1, 'With blocks: how much lower one block may stand than the next, as a share of the height.', pct],
    ['shapes.formTall', 'Tall for its width', 1, 12, 0.5, 1, 'With "Forms by width": how many times its own width a form may stand. At 4, a form 30 m wide stands 120 m at most; wide ones reach the full height.', (v) => (+v).toFixed(1) + ' x'],
    ['shapes.spikeOn', 'Limit spikes', 'toggle', null, null, 1, 'On: nothing thin stands tall and alone. A needle, a lone thin blade or a tower shot to the sky is cut down to a low stub. It is done on the finished land, after every stage that can make one. Stout rocks, however pointed, rocks standing in a crowd, ribs on a cliff and mesas are left as they are.'],
    ['shapes.spikeWidth', 'Spike width', 0, 600, 10, 1, 'With "Limit spikes": what counts as thin. At 0, needles only: things up to about three cells across. Higher: anything narrower than this, and then the big shapes are limited too, before the rivers work on them.', (v) => (v > 0 ? Math.round(v) + ' m' : 'needles')],
    ['shapes.spike', 'Tallest spike', 0, 300, 5, 1, 'With "Limit spikes": how far a thin thing may stand above the ground round it. At 0: twice its own width.', (v) => (v > 0 ? Math.round(v) + ' m' : '2 x width')],
    ['shapes.island', 'Island', 'toggle', null, null, 1, 'Sinks the edges under the sea.'],
    ['shapes.coast', 'Island size', 0.4, 1.2, 0.01, 1, 'How far the island reaches toward the edges.', pct],
    ['shapes.seaCliff', 'Sea cliffs', 0, 1, 0.01, 1, 'An island: at 0% the land slopes down into the sea all round. Higher, it keeps its height to the shore and drops there as a cliff, with coves, headlands and a few stacks off shore; where a valley comes down to the sea there is a low shore.', pct],
    ['shapes.beaches', 'Beaches', [0, 1, 2, 3], null, null, 1, 'An island: how many stretches of the coast come down low and gentle to the sea instead of ending in a cliff, each in a bay with a headland at either end: a strip of sand, then a coastal plain rising gently to the land behind. Lakes: "Sand" lays the sand on them. 0: none.'],
    ['shapes.beachLong', 'Beach length', 0.03, 0.3, 0.01, 1, 'With beaches: how much of the coast each beach takes, round the island.', pct],
    ['shapes.beachWide', 'Beach depth', 20, 250, 5, 1, 'With beaches: how far the sand reaches in from the water, rising 3 m in every 100.', m],
    ['shapes.beachBack', 'Coastal plain', 0, 2000, 50, 1, 'With beaches: how far in behind the sand the land may be brought down to a plain rising 8 m in every 100, until it meets the land as it was (the cliffs then stand back from the shore). 0: the land rises straight from the sand.', m],
  ] },
  rock: { label: 'Rock layers', stage: 2, on: 'rock.on', items: [
    ['rock.band', 'Band thickness', 3, 80, 1, 2, 'About how thick each band of rock is.', m],
    ['rock.contrast', 'Hard vs soft', 0, 1.5, 0.01, 2, 'How much harder the hard bands are than the soft ones. Hard bands stand as steps and cliffs; soft ones wear back into slopes.', x2],
    ['rock.hardShare', 'Share hard', 0.1, 0.9, 0.01, 2, 'How many of the bands are hard.', pct],
    ['rock.wobble', 'Band wobble', 0, 60, 1, 2, 'How far the bands rise and fall across the land.', m],
    ['rock.wobbleSize', 'Wobble size', 100, 4000, 50, 2, 'How far apart the rises and falls are.', m],
    ['rock.dip', 'Lean', 0, 85, 0.5, 2, 'Tilts every band: a few degrees for gently dipping beds, near upright for layers turned on end (they weather into standing fins).', deg],
    ['rock.dipDir', 'Lean direction', 0, 360, 5, 2, 'Which way the bands lean.', deg],
    ['rock.capOn', 'Cap rock', 'toggle', null, null, 2, 'A hard layer over the top that keeps the high ground flat. The dark line drawn round every cliff just under it has its own switch, "Shade under the cap", a little further down here and under Light.'],
    ['rock.cap', 'Cap starts at', 0.2, 1, 0.01, 2, 'How high up the cap rock begins (a share of the highest ground).', pct],
    ['rock.capHard', 'Cap hardness', 1, 40, 0.5, 2, 'How much harder the cap is than ordinary rock.', x1],
    ['view.underCap', 'Shade under the cap', 'toggle', null, null, 0, 'On: a dark line is drawn round every cliff just under the cap rock, at the height the cap starts, as if the cap hung out over the face. Off: no line. (The same switch as under Light.)'],
    ['rock.patch', 'Patchy hardness', 0, 1, 0.01, 2, 'The hard beds hard only in patches, soft between (beds turned on end then stand as a few separate fins).', pct],
    ['rock.patchSize', 'Patch size', 30, 3000, 10, 2, 'How big the patches are.', m],
    ['rock.joints', 'Cracks', 0, 1, 0.01, 2, 'Upright cracks that split the rock into columns; the water and the crumbling open them.', pct],
    ['rock.jointSize', 'Crack spacing', 8, 200, 1, 2, 'How far apart the cracks are.', m],
    ['rock.trueBands', 'True band colours', 'toggle', null, null, 8, 'On: every soft band is a colour between "Soft bands" and "Stripes", and every hard band between "Hard bands" and "Stripes". Off, as the first starts were made: red, green and blue are mixed separately, so some bands come out a hue that was not picked (olive, lilac).'],
    ['rock.tone', 'Rock tone', 0, 1, 0.01, 8, 'How pale the rock is: 100%, the colours below as they are; 0%, dark rock, under half as light. The Dino Lab has the same dial (its Clock window) and shows the same island in the same rock.', pct],
    ['rock.vary', 'Rock variance', 0, 1, 0.01, 8, 'How much the rock changes from pale to dark over the land, in broad stretches hundreds of metres across that run into one another. 0%: one even tone everywhere. 100%: with the rock tone at 50%, all the way from the dark rock to the pale. The same stretches as in the Dino Lab for the same seed.', pct],
    ['rock.hardColour', 'Hard bands', 'colour', null, null, 8, 'The colour of the hard bands.'],
    ['rock.softColour', 'Soft bands', 'colour', null, null, 8, 'The colour of the soft bands.'],
    ['rock.stripeColour', 'Stripes', 'colour', null, null, 8, 'Mixed into the soft bands, more in some than others.'],
    ['rock.capColour', 'Cap', 'colour', null, null, 8, 'The colour of the cap rock.'],
  ] },
  rivers: { label: 'Rivers', stage: 3, on: 'rivers.on', items: [
    ['rivers.start', 'Start size', [32, 64, 128, 256], null, null, 3, 'The rivers are worked out first on a coarse grid this many cells across (big cuts, fast), then on each size up, twice as fine, to the full size.'],
    ['rivers.time', 'How long', 0, 20, 0.1, 3, 'How much cutting in all: how far the canyons eat back into the high ground.', x1],
    ['rivers.ramp', 'Fine sizes get', 0.1, 1.5, 0.01, 3, 'Each finer size gets this share of the one before\'s time (below 1: big values first, then finer).', pct],
    ['rivers.m', 'Big rivers vs small', 0.2, 0.8, 0.01, 3, 'How much more a big river cuts than a small stream (higher: only the big ones cut).', x2],
    ['rivers.n', 'Steep cuts faster', 0.6, 2.5, 0.05, 3, 'How much faster water cuts on steep ground.', x2],
    ['rivers.spread', 'Water gathers', 1, 12, 0.5, 3, 'Low: water spreads over every lower neighbour. High: it all goes the steepest way, in single channels.', x1],
    ['rivers.deposit', 'Silt settles', 0, 3, 0.05, 3, 'How readily the carried mud settles where the water slows (filling the valley floors).', x2],
    ['rivers.sedSoft', 'Silt softness', 1, 10, 0.1, 3, 'How much easier settled mud is to cut than rock.', x1],
    ['rivers.uneven', 'Uneven wear', 0, 1, 0.01, 3, '0%: every bit of rock of one kind wears alike, and on a steep smooth face the rivers cut gullies a couple of cells apart, evenly, like the teeth of a comb (as the first starts were made). Higher: some ground wears faster than its neighbours, in broad patches and fine ones, so gullies come in mixed sizes at uneven spacing.', pct],
    ['rivers.edgeWear', 'Edges wear down', 'toggle', null, null, 3, 'On: the map\'s outermost row follows the ground just inside it down, so high ground at the border wears away with the land behind it. Off: the outermost row keeps its first height and can stand as a wall round the map (the three starts tuned before this keep it off).'],
    ['rivers.wayUp', 'Way up', 'toggle', null, null, 3, 'A way up onto the highest flat top, made as the land makes one: when the rivers are done, a gorge that the stream off the top has cut back into the rim, steep rock walls close on either side, its floor climbing from the ground below onto the top, never steeper than "Way up slope", with the rubble it brought down lying as a fan below its mouth. It is put where it moves the least ground, so every seed has its own; with "Ways onto the top" at 2 there is a second from another side. The later stages work on it like any other ground: the rain cuts gullies in it, the cliffs crumble into it, a stream runs down it.'],
    ['rivers.waySlope', 'Way up slope', 10, 30, 1, 3, 'With a way up or a way through: the steepest its floor climbs anywhere. A big animal walks ground up to 35 degrees; the rain and the crumbling roughen the floor, so keep it well under that.', deg],
    ['rivers.wayWide', 'Way up width', 10, 150, 5, 3, 'With a way up or a way through: how wide its floor is where it is cut deep, a gorge, in metres (a big animal is about 3 m across, so 30 m lets a herd go up a few at a time). Where it is hardly cut, a fan or a saddle, the floor is twice as wide.', m],
    ['rivers.wayWall', 'Gorge walls', 45, 85, 1, 3, 'With a way up or a way through: how steep the walls are where it is cut into the rock. The island\'s cliffs stand at 80 degrees and more; walls steeper than the rock holds crumble, and the rubble lies along the foot of the walls on the floor.', deg],
    ['rivers.wayUps', 'Ways onto the top', 1, 3, 1, 3, 'With a way up: how many gorges lead up onto the highest top, each from another side of it (at least a third of the way round from the others), the second coming up from other ground than the first where there is some.'],
    ['rivers.join', 'Join the pieces', 'toggle', null, null, 3, 'On: every stretch of ground a big animal can walk that is at least "Smallest piece joined" is joined to the biggest, so the animals can roam the whole island: between two stretches of low ground, a valley or a low pass cut through the thinnest band of cliff between them; onto a high top, a gorge. Each is put where it moves the least ground, the biggest piece first, and made like the way up (the rain, the weather and the crumbling then work on it). At the end, in the Lakes stage, the stream down each way works its floor into an even slope again, and where the rain or the crumbling has broken a narrow neck between a stretch and the biggest, a track is worked across it (never up a cliff).'],
    ['rivers.joinHa', 'Smallest piece joined', 1, 20, 0.5, 3, 'With Join the pieces: a stretch of ground smaller than this is left as it is (a ledge, a small bench, a little top), in hectares (a hectare is 100 m by 100 m).', (v) => (+v).toFixed(1) + ' ha'],
  ] },
  rain: { label: 'Raindrops', stage: 4, on: 'rain.on', items: [
    ['rain.drops', 'Drops per cell', 1, 12, 1, 4, 'How many raindrops fall on each cell (each runs downhill wearing a groove).'],
    ['rain.life', 'Drop life', 20, 800, 10, 4, 'How many cells a drop runs before it dries (long life: long gullies).'],
    ['rain.inertia', 'Momentum', 0, 0.9, 0.01, 4, 'How much a drop keeps going its own way instead of straight downhill.', x2],
    ['rain.capacity', 'Carrying', 0.5, 30, 0.5, 4, 'How much soil a fast drop on a steep slope can carry.', x1],
    ['rain.erode', 'Pick-up', 0.01, 1, 0.01, 4, 'How quickly a drop picks up soil it has room for.', x2],
    ['rain.deposit', 'Drop-off', 0.01, 1, 0.01, 4, 'How quickly a drop lays down soil it can\'t carry.', x2],
    ['rain.evap', 'Drying', 0.001, 0.05, 0.001, 4, 'How much of a drop dries each step.', (v) => (v * 100).toFixed(1) + '%'],
    ['rain.brush', 'Brush', [1, 2, 3], null, null, 4, 'How many cells round a drop it wears (1: the sharpest grooves).'],
    ['rain.chutesOn', 'Chutes', 'toggle', null, null, 4, 'Water pouring off every cap edge combs the steep faces into rounded ribs with narrow chutes between, straight down to the foot.'],
    ['rain.chuteSpacing', 'Chute spacing', 8, 200, 1, 4, 'How far apart the chutes are.', m],
    ['rain.chuteDepth', 'Chute depth', 0, 80, 0.5, 4, 'How deep the chutes cut at most (shallower on low faces).', m],
    ['rain.chuteEven', 'Chute evenness', 0, 1, 0.01, 4, '100%: every chute alike and evenly spaced, a comb (as the starts were made). Lower: the gullies bunch and spread along a face and differ in size, a few big ones among many small, as real ribs are; the biggest cut deeper than "Chute depth".', pct],
  ] },
  weather: { label: 'Weathering', stage: 5, on: 'weather.on', items: [
    ['weather.rounds', 'Rounds', 1, 30, 1, 5, 'How many rounds of weathering, each followed by a little crumbling that carries the loosened rock down.'],
    ['weather.wearOn', 'Thin rock wears', 'toggle', null, null, 5, 'Rock open to the air on many sides (crests, spurs, pinnacles) wears faster; a fin open on both sides wears fastest and comes down.'],
    ['weather.wear', 'Wear', 0, 2, 0.01, 5, 'How fast exposed rock wears.', x2],
    ['weather.fin', 'Fin width', 4, 200, 1, 5, 'Fins and spurs thinner than this are worn from both sides and come down.', m],
    ['weather.frostOn', 'Frost', 'toggle', null, null, 5, 'Water freezing in cracks breaks rock off: most in the cracks, on steep open faces and in soft rock.'],
    ['weather.frost', 'Frost strength', 0, 3, 0.01, 5, 'How much rock the frost breaks off each round.', x2],
    ['weather.frostHigh', 'Colder up high', 0, 1, 0.01, 5, 'How much more the frost works toward the top of the land than at the bottom.', pct],
    ['weather.lower', 'Lower soft rock', 0, 400, 1, 5, 'Soft rock worn down and washed away by this much in all, hard rock hardly at all: hard beds stand up.', m],
    ['weather.slotsOn', 'Slots', 'toggle', null, null, 5, 'The cracks under a cliff\'s rim cut down into slots, so the band under the cap breaks into separate columns with dark gaps.'],
    ['weather.slots', 'Slot depth', 0, 150, 1, 5, 'How deep the slots cut.', m],
    ['weather.slotReach', 'Slots reach', 2, 100, 1, 5, 'How far back from the rim the slots run.', m],
    ['weather.slotsEverywhere', 'Slots everywhere', 'toggle', null, null, 5, 'Every crack becomes a slot, not only near a rim: a plateau breaks into free-standing pillars (a stone forest).'],
    ['weather.slotsBelow', 'Slots below', 0.05, 1, 0.01, 5, 'With slots everywhere: only below this share of the height (a field of hoodoos under an unbroken rim).', pct],
    ['weather.slotsGone', 'Blocks gone', 0, 1, 0.01, 5, 'With slots everywhere: how many whole blocks between the cracks are cut down to the floor, leaving the pillars standing apart.', pct],
    ['weather.slotsTall', 'Tall and short stretches', 0, 1, 0.01, 5, 'With slots everywhere: the standing stones are tall over some stretches of the land, short stumps over others, and worn right down in places. 0%: every stretch alike.', pct],
    ['weather.slotsTallSize', 'Stretch size', 100, 3000, 10, 5, 'How far across one stretch of tall or short stones is.', m],
    ['weather.billowOn', 'Cauliflower', 'toggle', null, null, 5, 'Rounded billows on the rock, as weathered rock wears into (bigger on hard rock).'],
    ['weather.billow', 'Billow height', 0, 12, 0.1, 5, 'How tall the billows are.', x1],
    ['weather.billowSize', 'Billow size', 3, 200, 1, 5, 'How wide the billows are.', m],
  ] },
  crumble: { label: 'Crumble', stage: 6, on: 'crumble.on', items: [
    ['crumble.iters', 'Rounds', 0, 400, 5, 6, 'How many rounds of crumbling.'],
    ['crumble.hard', 'Hard rock stands', 45, 89.5, 0.5, 6, 'The steepest a face of hard rock stays (89.5°: pillars stand as columns).', deg],
    ['crumble.soft', 'Soft rock stands', 20, 70, 1, 6, 'The steepest soft rock stays; steeper, it slumps.', deg],
    ['crumble.scree', 'Scree stands', 20, 45, 1, 6, 'The steepest a heap of fallen rock stays (its fans and cones at the cliffs\' feet).', deg],
    ['crumble.creep', 'Loose creep', 0, 0.1, 0.002, 6, 'How much loose rock creeps on loose rock, smoothing small steps out of a talus slope.', x2],
    ['crumble.boulders', 'Boulders', 'toggle', null, null, 'b', 'Boulders on the fallen rock, bigger nearer the cliff and from harder rock, the colour of the band they broke off.'],
    ['crumble.density', 'Boulder density', 0, 1, 0.01, 'b', 'How many boulders.', pct],
    ['crumble.size', 'Boulder size', 0.5, 40, 0.5, 'b', 'How big the biggest boulders are.', m],
    ['crumble.blocky', 'Broken blocks', 'toggle', null, null, 'b', 'On: the fallen rocks are angular blocks standing up out of the ground, a few big and many small. Off: flat slabs and round lumps, a third buried.'],
    ['crumble.screeWear', 'Water wears the scree', 0, 1, 0.05, 6, 'The scree is laid after the rivers and the rain are done, so every apron is a smooth cone. Higher: the rain runs again over the finished scree, the softest ground on the map: rills and gullies down the aprons, their fines carried out onto the floor. 0%: untouched, as before.', pct],
    ['crumble.joints', 'Cliffs break along joints', 0, 300, 5, 6, 'The cap rock (everything above "Cap starts at", Rock) is cut along straight joints that run right across the land in two directions, at uneven spacing: blocks about this many metres wide, the wide ones split again. A block whose middle stands on the cap stands whole, flat on top with a square rim and straight sides: buttresses and square columns of unequal width. A block whose middle is off the cap falls to a slope of fallen rock. 0: off. A block is never narrower than about ten cells.', (v) => (v > 0 ? Math.round(v) + ' m' : 'off')],
    ['crumble.jointsTurn', 'Joints run', 0, 90, 1, 6, 'With the joints: which way they run across the land. At 0 they run square to the map and every wall is a flat face; turned, a wall crosses the cells at a slant and is drawn as fine upright steps.', deg],
    ['crumble.clefts', 'Clefts', 0, 1, 0.05, 6, 'With the joints: how many of them are cut open as deep narrow clefts, as deep as the wall at its edge and climbing inward. More often along a block\'s own side than along a split inside it.', pct],
    ['crumble.wallLedges', 'Wall ledges', 0, 1, 0.05, 6, 'With the joints: how many of the blocks at a wall\'s edge stand only part-way up, as hard ledges at one of two heights.', pct],
    ['crumble.thumbs', 'Thumbs', 0, 1, 0.05, 6, 'With the joints: how many small blocks just off a wall are left standing alone as slender spires, a gap all round them.', pct],
    ['crumble.skirtSteps', 'Skirt ledges', 0, 60, 1, 6, 'The slope under the cap rock stepped into ledges about this many metres thick, each a level tread and a riser, of uneven thickness, a few strong and most faint; a ledge runs on across the skirt\'s ribs and gullies. 0: off. Thin ones a cell cannot hold are drawn by "Ledges on slopes" (Light).', (v) => (v > 0 ? Math.round(v) + ' m' : 'off')],
    ['crumble.skirtRibs', 'Skirt ribs kept', 0, 1, 0.05, 6, 'With skirt ledges: how much of the depth of a skirt\'s ribs and gullies is kept. 100%: all of it, as the rivers and the rain cut them. Lower: the gullies shallower, so the ledges that cross them are the bolder shape.', pct],
    ['crumble.rubble', 'Rubble at the wall', 0, 1, 0.05, 6, 'Fallen rock heaped at the foot of standing rock, more under a taller wall, in uneven heaps; the boulders are placed on it.', pct],
    ['crumble.bigAtWall', 'Biggest at the wall', 'toggle', null, null, 'b', 'On: the biggest boulders lie against the wall, smaller out on the apron. Off: small against the wall, the biggest furthest out.'],
    ['crumble.facets', 'Broken faces', 'toggle', null, null, 0, 'Slab boulders shaded by their flat broken faces (a lit top, dark sides); off, every boulder shaded smooth.'],
  ] },
  lakes: { label: 'Lakes', stage: 7, on: 'lakes.on', items: [
    ['lakes.depth', 'Shallowest', 0, 5, 0.1, 7, 'Hollows shallower than this stay dry.', x1],
    ['lakes.smallest', 'Smallest lake', 0, 0.005, 0.0001, 7, 'Hollows covering less than this share of the land stay dry.', (v) => (v * 100).toFixed(2) + '%'],
    ['lakes.sea', 'Sea level', -100, 200, 1, 7, 'An island\'s sea (metres).', m],
    ['lakes.fillDry', 'Fill dry hollows', 0, 1, 0.05, 7, 'A hollow too small to hold a lake is left as a round pit in the land. This fills each one with silt, this much of the way to where it would spill over: at 0 the pits stay, at 1 each is a level pan. It works with the lakes on or off.', pct],
    ['lakes.rivers', 'Rivers as water', 'toggle', null, null, 7, 'On: wherever enough of the land drains through a place (the next slider), a river runs there, drawn as water over its bed, wider and deeper the more land drains to it; each runs on down to the sea or a lake. The water is the lab\'s own count, the same that greens the valley floors (the Rivers view shows it). Off: only the lakes are water.'],
    ['lakes.riverArea', 'Smallest river', 0.02, 2, 0.01, 7, 'With rivers as water: how much land must drain through a place for a river to run there (square kilometres). Lower: more and longer rivers, reaching further up the valleys.', (v) => (+v).toFixed(2) + ' km²'],
    ['lakes.springs', 'Springs', 'toggle', null, null, 7, 'On: every stretch of ground a big animal can walk (gentler than 30 degrees, all joined up) of 2 hectares or more that has no river, pond or lake on it or beside it gets a spring: a small pool where its water gathers most. A high plateau ringed by cliffs, a bench or a ridge between gorges then has water of its own, so nothing that can walk there is cut off from a drink.'],
    ['lakes.springFar', 'Farthest from water', 0, 1500, 50, 7, 'With springs: wherever an animal would have to walk further than this to fresh water (over ground a big animal can walk), a spring where the water gathers most nearby, again until nowhere is that far. 0: off (only the stretches with no water at all get one).', (v) => +v > 0 ? Math.round(v) + ' m' : 'off'],
    ['lakes.sand', 'Sand', 'toggle', null, null, 7, 'An island: low gentle shore by the sea is sand, with the shallows off it (Shapes: "Beaches" makes such shore). Close up it is mottled, with pale bits of shell, ripples from the wind and a darker band where the sea wets it. The wave-cut step leaves the sand as it is.'],
    ['lakes.sandTop', 'Sand up to', 1, 10, 0.5, 7, 'With sand: how high over the sea the sand reaches.', m],
    ['lakes.sandAll', 'Sand on shallow shores', 'toggle', null, null, 7, 'With sand, an island: beyond the bays, any stretch of coast where the land comes down low and gentle to the water and the sea off it stays shallow (no deeper than 3 m for 20 m out) is sand too. And no sand anywhere near a cliff (the next slider): a cliff stays rock down to the water.'],
    ['lakes.cliffDeg', 'Cliffs steeper than', 20, 60, 1, 7, 'With sand on shallow shores: ground steeper than this is a cliff, and no sand lies within 25 m of one.', deg],
    ['lakes.biggest', 'Biggest lake', 0, 20, 0.5, 7, 'A lake bigger than this (hectares; one hectare is 100 m by 100 m) drains down through a cut in its rim, where its water spills out, until it is no bigger: a river runs out through the cut. 0: every lake as big as its hollow makes it.', (v) => +v > 0 ? (+v).toFixed(1) + ' ha' : 'any size'],
    ['lakes.waveStep', 'Wave-cut step', 0, 6, 0.5, 7, 'An island: the sea cuts a level step into the shore. Ground up to this many metres over the sea is taken down to a shelf just under water, and the sea bed close to the land brought up to it: the land ends in a low bank, the waterline is one clean line, with a band of shallow water along it. 0: off.', (v) => (v > 0 ? (+v).toFixed(1) + ' m' : 'off')],
  ] },
  colour: { label: 'Colour', stage: 8, on: 'colour.on', items: [
    ['colour.green', 'Green', 0, 1, 0.01, 8, 'How green the ground goes where water gathers.', pct],
    ['colour.wetLo', 'Green from', 1, 12, 0.1, 8, 'How much water a place needs before it greens (higher: only the valley floors).', x1],
    ['colour.siltGreen', 'Green on mud', 0, 1, 0.01, 8, 'How much the mud the water laid down greens the floors too.', pct],
    ['colour.floorDark', 'Floor mottle', 0, 1, 0.01, 8, 'Darker, patchy valley floors.', pct],
    ['colour.screeAmt', 'Scree', 0, 1, 0.01, 8, 'How strongly loose fallen rock shows.', pct],
    ['colour.flatPale', 'Pale tops', 0, 1, 0.01, 8, 'How weathered and pale flat ground looks.', pct],
    ['colour.noise', 'Speckle', 0, 1.5, 0.01, 8, 'Small changes of colour so no face is flat paint.', x2],
    ['colour.faceBands', 'Face stripes', 0, 1, 0.01, 0, 'How strongly the rock bands show as stripes and ledges on cliff faces.', pct],
    ['colour.clump', 'Clump size', 4, 120, 1, 8, 'How big the clumps of trees and bushes on the floors are.', m],
    ['colour.bench', 'Bands on benches', 0, 1, 0.01, 8, 'How sharply the rock bands show on gentle ground too, as rings and benches (0: only on faces).', pct],
    ['colour.sand', 'Sand', 'colour', null, null, 8, 'The colour of the beaches\' sand (Lakes: "Sand").'],
    ['colour.topGreen', 'Green on tops', 0, 1, 0.01, 8, 'Moss, lichen and trees on flat high tops of hard rock (pillars, mesas).', pct],
    ['colour.blocks', 'Rock blocks', 0, 30, 0.5, 0, 'Up close, bare rock split by cracks into rounded blocks this big (0: none).', m],
    ['colour.rockPlants', 'Plants on rock', 0, 1, 0.05, 8, 'Bushes and small trees rooted on cliffs; and, with hard edges on (Light), grass on every flat step of a cliff, moss on its damp shaded faces and green hanging under the bed joints.', pct],
    ['colour.patchWide', 'Wider patches', 0, 1, 0.05, 8, 'With real trees and plants on rock: how wide the patches of forest on steep ground are. 0%: as before, thin tongues with bare rock between. 100%: each tongue two to three times as wide, so neighbours nearly meet and only narrow ribs and the sheerest faces stay bare.', pct],
    ['colour.mossUnder', 'Green under the patches', 0, 1, 0.05, 8, 'With real trees and hard edges (Light): under and round every patch of forest on steep ground the rock itself is green (moss, fern and bush as colour, a little roughness in the shading), fading at the patch\'s ragged edge, so no bare rock shows between the crowns.', pct],
    ['colour.clingers', 'Clinging plants', 'toggle', null, null, 8, 'With real trees. On: palms, horsetails, cycads and tree ferns stand upright and only on ground they could stand on; steep rock carries the kinds that cling (the hazel bush, the big trees small as bush, ferns), each with its foot set into the rock. Off: as before.'],
    ['colour.floraDeep', 'Deep greens', 0, 1, 0.05, 0, 'With real trees: deeper, less yellow greens; each crown darker low down; and a whole patch darker on the side of the land turned from the sun.', pct],
    ['colour.scrub', 'Scrub', 0, 1, 0.05, 't', 'With real trees (a desert\'s kinds: junipers, sage, dry grass): plants all over the gentle ground, a few everywhere and many where the water gathers (the washes, the feet of the skirts, the low ground), fewer on the skirts, none on the walls; and, with hard edges, the land itself drawn with a bush and its shadow wherever one would stand, so the scrub carries on beyond the real plants. 0%: off.', pct],
    ['colour.floraPatch', 'Plants in patches', 0, 1, 0.05, 't', 'With real trees: the plants on the open ground stand in patches, by a patchy pattern a few hundred metres across and where the water gathers, thick inside a patch and thinning at its ragged edge, the steeper the fewer: on a slope a third of the ground in a patch, on steep ground only tongues of the thickest. 0%: as before, each plant on its own wherever things grow.', pct],
    ['view.plantReach', 'Plants reach', 0, 4000, 100, 0, 'With scrub: how far from the camera the real plants are drawn (all of them to half this, fewer beyond). Further costs more; beyond it the land\'s own dots carry the scrub. 0: as the trees, Tree reach.', (v) => v > 0 ? (v / 1000).toFixed(1) + ' km' : 'as trees'],
    ['view.grass', 'Grass', ['off', 'light', 'normal', 'full'], null, null, 0, 'With real trees: grass tufts all over the gentle ground round the camera, thick where the plants grow (the washes, the feet of the skirts, the low ground) and thin on the red sand between; past where the tufts end, the ground itself is drawn the olive and yellow of the grass. light: tufts to 150 m, fewer; normal: to 260 m; full: closer set, to 420 m, the heaviest. off: no grass.'],
    ['view.grassColour', 'Grass colour', ['patches', 'lush', 'even'], null, null, 0, 'With grass. patches: broad patches of greener grass on the low, wetter ground (the washes, the feet of the skirts, the low ground) and dry yellow-gold grass elsewhere, the same patches on the tufts near by and on the ground far off, so they read from above too; and patches of shorter grass among the taller. even: as before, the one olive and gold all over and every tuft its full height. lush: the same patches for a wet green land (the islands), fresh green and green-gold, a little darker, as grass under a jungle\'s shade.'],
    ['colour.flora', 'Real trees', 'toggle', null, null, 8, 'On: the trees are the Flora Library\'s own Map-tier trees (about 100 triangles each, with their leaf and bark pictures), each kind where it would grow: palms low by the sea, ferns and bracken on the rock, the big trees on gentler ground. Off: the lab\'s plain cones and blobs.'],
    ['colour.capOnly', 'Pale only on the cap', 'toggle', null, null, 8, 'On: only the cap rock on top is pale. Off: every bare hard flat is paled toward the cap colour.'],
    ['colour.paleAt', 'Pale above', 0, 1, 0.01, 8, 'With "Pale only on the cap": the height above which bare flat rock is pale (a share of the highest ground); 0: the cap rock\'s own height.', pct],
    ['colour.trees', 'Trees', 'toggle', null, null, 't', 'Trees where things grow: pines, junipers and bushes on the floors, at the rocks\' feet and on green tops.'],
    ['colour.treeDensity', 'Tree density', 0, 1, 0.01, 't', 'How many trees.', pct],
    ['colour.treeSize', 'Tree height', 2, 30, 0.5, 't', 'How tall the tallest trees are.', m],
    ['colour.scree', 'Scree', 'colour', null, null, 8, 'Loose fallen rock.'],
    ['colour.soil', 'Soil', 'colour', null, null, 8, 'Loose ground on the flat.'],
    ['colour.grass', 'Grass', 'colour', null, null, 8, 'Where water gathers.'],
    ['colour.plain', 'Plain', 'colour', null, null, 8, 'The one colour when this stage is off.'],
  ] },
  light: { label: 'Light', stage: 9, items: [
    ['view.sunAz', 'Sun direction', 0, 360, 1, 9, 'Where the sun is round the land.', deg],
    ['view.sunEl', 'Sun height', 5, 85, 1, 9, 'How high the sun is.', deg],
    ['view.exag', 'Height x', 0.5, 3, 0.05, 9, 'Draws the land taller than it is (the erosion is worked out at true height).', x2],
    ['view.exposure', 'Brightness', 0.4, 2, 0.01, 0, 'How bright the light is.', x2],
    ['view.sat', 'Colour strength', 0, 1.5, 0.01, 0, 'How strong every colour is in the Shaded view: lower for quieter, greyer colours, higher for richer. The brightest reds are not a colour of their own: they are the rock\'s band colours on faces turned straight to the sun, where the strong light and the picture\'s contrast push the red up and the green and blue down (a face coloured 140, 68, 54 is drawn 166, 61, 41). Speckle does not reach steep faces, and Warm light makes the land less red, not more. At 60% those faces are back to about the colour picked.', pct],
    ['view.mist', 'Mist', 0, 1, 0.01, 0, 'Mist lying in the low ground: between pillars, in the valleys.', pct],
    ['view.mistTop', 'Mist reaches', 0.05, 1, 0.01, 0, 'How high up the land the mist reaches.', pct],
    ['view.softEdges', 'Soft colour edges', 'toggle', null, null, 0, 'On: where two colours of the land meet (a pale cap against a red wall, green against sand) the edge is an uneven natural line. Off: the edge follows the cells, in saw-teeth and stair-steps (as the first starts were drawn).'],
    ['view.sideTex', 'Texture from the side', 'toggle', null, null, 0, 'The rock\'s texture laid on steep faces from the side, and a cliff coloured by its own bands wherever it is steep, so nothing is pulled into streaks down a face.'],
    ['view.warm', 'Warm light', 'toggle', null, null, 0, 'A warm sun (warmer low down), blue sky in the shade, light thrown back from the ground, a lavender haze starting nearer. Off: the whiter light of the first rounds.'],
    ['view.underCap', 'Shade under the cap', 'toggle', null, null, 0, 'On: a dark line is drawn round every cliff just under the cap rock, at the height the cap starts (Rock: "Cap starts at"), as if the cap hung out over the face. Off: no line.'],
    ['view.cracks', 'Draw crack lines', 'toggle', null, null, 0, 'On: the cracks (Rock: "Cracks") are drawn as dark lines on steep faces, and close up bare rock is drawn split into blocks ("Rock blocks"): useful for seeing how close the cracks are. Off: none of those lines are drawn. The cracks still shape the land in every stage either way.'],
    ['view.hardEdges', 'Hard edges', 0, 1, 0.05, 0, 'On steep bare rock the smooth shading is traded for each face\'s own slope, so blocks, steps and corners show as flat faces meeting at edges instead of rounded folds. 0%: smooth, as before. No lines are drawn.', pct],
    ['view.bedSteps', 'Bed steps', 0, 30, 0.5, 0, 'With hard edges: the rock\'s beds show on steep faces as steps this many metres thick, each with a lit lip and a shaded underside, broken at the joints like square-cut blocks. Shading only, no lines. 0: off.', (v) => v > 0 ? (+v).toFixed(1) + ' m' : 'off'],
    ['view.bedUneven', 'Uneven beds', 0, 1, 0.05, 0, 'With the rough rock and bed steps: the beds of unequal thickness and strength, a few bold and most faint, so they read as rock layers and not as evenly ruled lines. 0%: every bed as thick as the next, as before.', pct],
    ['view.slopeBeds', 'Ledges on slopes', 0, 1, 0.05, 0, 'With hard edges and bed steps: a slope too gentle to be a cliff (a butte\'s skirt) is shaded as a stack of thin beds, each a level tread and a short riser, of uneven thickness, a few strong and most faint, broken along their length. Shading only; fainter on loose rock, and gone where they would be finer than a pixel.', pct],
    ['view.contrast', 'Contrast', 0, 1, 0.05, 0, 'With hard edges: rock that reads as rock and not as dough. Clefts, the foot of a wall and the underside of a ledge go dark (less fill light where little sky is seen), shadows have a harder edge, a face that catches the sun is brighter and one turned from it darker, with dark stains under the ledges. 0%: as before.', pct],
    ['view.sunShadow', 'Sharp shadows', 0, 1, 0.05, 0, 'With hard edges: the sun\'s shadow worked out for every pixel, from the land\'s heights toward the sun, instead of the baked one (one number a cell, its edge blurred). Its edge is as soft as the real sun makes it: crisp near what casts it, a little softer far off, so a butte\'s shadow lies sharp across the floor and a lit face meets its shaded neighbour at a clean line. 0%: the baked shadow, as before.', pct],
    ['view.deepShade', 'Deep shade', 0, 1, 0.05, 0, 'With hard edges: less light from the sky in the hollows, read from the ground round each point: clefts, gullies and the foot of a wall go darker, rims and ribs keep their light. No line is drawn. 0%: off.', pct],
    ['view.bounce', 'Warm bounce', 0, 1, 0.05, 0, 'With hard edges: sunlight thrown back up from the floor into the faces turned away from the sky, in the floor\'s own colour, so a shaded red wall glows warm instead of going grey. 0%: as before.', pct],
    ['view.rough', 'Rough rock', 0, 4, 0.1, 0, 'With hard edges: steep bare rock near the camera is drawn with a finer mesh pushed out along the face by this many metres at most: the beds stand out as ledges with square lips over cut-back beds (small overhangs), blocks between the joints sit in and out with corners, clefts wander between them. 0: off, the land\'s own smooth sheet.', (v) => v > 0 ? (+v).toFixed(1) + ' m' : 'off'],
    ['view.roughFine', 'Roughness detail', ['coarse', 'normal', 'fine'], null, null, 0, 'How fine the rough rock\'s mesh is and how far from the camera it reaches: coarse (500 m, the lightest), normal (800 m), fine (900 m, four times the triangles). The count is shown under Times.'],
    ['view.wetFoot', 'Wet foot', 0, 30, 0.5, 0, 'An island, with hard edges: the rock is dark and wet up to this many metres above the sea, and moss grows lowest. 0: off.', (v) => v > 0 ? (+v).toFixed(1) + ' m' : 'off'],
    ['view.streaks', 'Run-off streaks', 0, 1, 0.05, 0, 'With hard edges: pale streaks down a cliff where water runs off it, on some faces more than others.', pct],
    ['view.screeRough', 'Rough scree', 0, 1, 0.05, 0, 'With hard edges: slopes of loose rock are shaded as lumps and blocks of mixed sizes in the rock\'s own colours with dust between, not as a smooth sheet.', pct],
    ['view.floraReach', 'Tree reach', ['near', 'normal', 'far'], null, null, 0, 'With real trees: how far from the camera they are drawn. All of them up close, then fewer and larger so the canopy stays closed, none beyond: near (to 1.4 km, the lightest), normal (2.6 km), far (5 km). The count is under Times.'],
    ['view.floraClose', 'Trees at arm\'s length', ['potato', 'normal'], null, null, 0, 'With real trees: the tier a tree is drawn in within about 35 m of the camera. potato: the lighter tier used out to 110 m. normal: the library\'s Normal tier, with many more leaves; only the handful of trees nearest the camera.'],
    ['view.softLines', 'Fewer face lines', 'toggle', null, null, 0, 'Dark lines under ledges only where the rock really steps from hard to soft, and lighter fluting. Off: more and darker lines.'],
    ['view.strata', 'Striped sides', 'toggle', null, null, 0, 'The block\'s sides cut through the rock bands.'],
  ] },
};
  WIN.sky = { label: 'Sky', items: [
    ['view.sky', 'Sky', 'toggle', null, null, 0, 'On: the Sky Lab\'s sky behind the land (worked out from the sun through the air, with white heaped clouds lit by it), and the land lit in its colours: the sun\'s, the sky\'s, the clouds\' shadows on the ground. It is made once, as a picture, and again only when the sun or these settings change. Off: the plain pale sky.'],
    ['view.skyCloud', 'Clouds', 0, 0.6, 0.01, 0, 'With the sky: how much of the sky the heaped clouds cover, seen from below. 0%: a clear sky.', pct],
    ['view.skyCloudSize', 'Cloud size', 0.3, 3, 0.05, 0, 'With the sky: how big the clouds are.', x2],
    ['view.skyHaze', 'Air haze', 0.2, 3, 0.05, 0, 'With the sky: how hazy the air is. Low: a deep blue sky to the horizon. High: a paler, whiter sky.', x2],
    ['view.farHaze', 'Far haze', 0, 1, 0.05, 0, 'With the sky: far land fades toward the sky\'s own colour just over the horizon behind it, a little bluer: far buttes and mesas lighter and bluer the further they are, as in a photograph of a big country. 0%: the haze as before.', pct],
    ['view.horizon', 'Far plain', 'toggle', null, null, 0, 'With the sky: the ground runs on past the edge of the land as a flat plain to the horizon, with a line of far mesas in the haze where it meets the sky. Off: the land is a block standing in the sky. Round an island: the sea, out to the horizon.'],
  ] };
const MENU = [
  { id: 'starts', label: 'Starts', title: 'Ready-made starts' }, { id: 'size', label: 'Size' },
  { id: 'shapes', label: '1 Shapes', title: 'Stage 1: big shapes' }, { id: 'rock', label: '2 Rock', title: 'Stage 2: rock layers' },
  { id: 'rivers', label: '3 Rivers', title: 'Stage 3: rivers, coarse to fine' }, { id: 'rain', label: '4 Rain', title: 'Stage 4: raindrops' },
  { id: 'weather', label: '5 Weather', title: 'Stage 5: weathering (thin rock wears, frost, cauliflower)' }, { id: 'crumble', label: '6 Crumble', title: 'Stage 6: crumble, talus and boulders' },
  { id: 'lakes', label: '7 Lakes', title: 'Stage 7: lakes' }, { id: 'colour', label: '8 Colour', title: 'Stage 8: colour from the land' },
  { id: 'light', label: '9 Light', title: 'Stage 9: the light, and how it is drawn' },
  { id: 'sky', label: 'Sky', title: 'The sky, the haze and the far plain (the Sky Lab\'s sky)' },
  { id: 'times', label: 'Times', title: 'How long each stage took' },
  { id: 'ratings', label: 'Ratings', title: 'My ratings' },
];
const menus = makeMenus({ items: MENU, title: 'Erosion Lab', onOpen: (id, on) => { if (on) refresh(id); }, top: () => document.querySelector('.el-top').getBoundingClientRect().bottom });

// ---- building a window's controls ----
const refreshers = {};
function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function control(it) {
  const [k, label, a, b, step, stage, tip, fmt] = it;
  const row = el('div', 'cw-slider'); row.title = tip || '';
  const lab = el('span', 'kl-label', label); row.append(lab);
  if (Array.isArray(a)) {
    const box = el('div', 'cw-row');
    const chips = a.map((v) => { const c = el('button', 'chip', String(v)); c.onclick = () => { set(k, v); changed(stage); sync(); }; box.append(c); return [v, c]; });
    const sync = () => chips.forEach(([v, c]) => c.classList.toggle('on', get(k) === v));
    sync(); row.append(box); return [row, sync];
  }
  if (a === 'toggle') {
    const c = el('button', 'chip'); const sync = () => { c.textContent = get(k) ? 'On' : 'Off'; c.classList.toggle('on', !!get(k)); };
    c.onclick = () => { set(k, !get(k)); changed(stage); refreshAll(); }; sync(); row.append(c); return [row, sync];
  }
  if (a === 'colour') {
    const c = el('input', 'kl-colour'); c.type = 'color'; c.value = get(k); c.oninput = () => { set(k, c.value); changed(stage); };
    row.append(c); return [row, () => { c.value = get(k); }];
  }
  if (a === 'seed') {
    // (the seed's number can be typed: tap it, type, press Enter; the keyboard only comes up when he taps the box)
    const v = el('input', 'kl-val kl-seed'); v.type = 'number'; v.min = 1; v.step = 1; v.inputMode = 'numeric'; const dice = el('button', 'chip', 'New seed');
    const sync = () => { v.value = String(get(k)); };
    v.onchange = () => { set(k, Math.max(1, Math.floor(+v.value || 1))); changed(stage); sync(); v.blur(); };
    dice.onclick = () => { set(k, 1 + Math.floor(Math.random() * 99999)); changed(stage); sync(); };
    const prev = el('button', 'chip', '−'), next = el('button', 'chip', '+');
    prev.onclick = () => { set(k, Math.max(1, get(k) - 1)); changed(stage); sync(); }; next.onclick = () => { set(k, get(k) + 1); changed(stage); sync(); };
    sync(); row.append(prev, v, next, dice); return [row, sync];
  }
  const r = el('input'); r.type = 'range'; r.min = a; r.max = b; r.step = step;
  const v = el('span', 'kl-val');
  const show = () => { v.textContent = fmt ? fmt(get(k)) : String(get(k)); };
  r.oninput = () => { set(k, +r.value); show(); changed(stage); };
  const sync = () => { r.value = get(k); show(); };
  sync(); row.append(r, v); return [row, sync];
}
function stageHead(w) {
  const row = el('div', 'cw-row');
  const sync = [];
  if (w.on) {
    const c = el('button', 'chip'); const s = () => { c.textContent = get(w.on) ? 'Stage on' : 'Stage off'; c.classList.toggle('on', !!get(w.on)); };
    c.onclick = () => { set(w.on, !get(w.on)); changed(w.stage); s(); }; s(); row.append(c); sync.push(s);
  }
  if (w.stage) { const t = el('span', 'cw-note'); t.dataset.time = w.stage; row.append(t); }
  return [row, () => sync.forEach((f) => f())];
}
function build(id) {
  const body = menus.body(id); if (body.dataset.built) return; body.dataset.built = '1';
  if (id === 'starts') return buildStarts(body);
  if (id === 'times') return buildTimes(body);
  if (id === 'ratings') return buildRatings(body);
  const w = WIN[id], fns = [];
  const sec = el('div', 'cw-sec');
  const [head, hs] = stageHead(w); sec.append(head); fns.push(hs);
  for (const it of w.items) { const [row, s] = control(it); sec.append(row); fns.push(s); }
  body.append(sec);
  refreshers[id] = () => fns.forEach((f) => f());
}
function refresh(id) { build(id); if (refreshers[id]) refreshers[id](); showTimes(); }
function refreshAll() { for (const id in refreshers) refreshers[id](); }
function buildStarts(body) {
  const sec = el('div', 'cw-sec'); sec.append(el('div', 'cw-h', 'Ready-made starts'));
  const row = el('div', 'cw-row');
  const chips = PRESETS.filter((p) => !p.hidden).map((p) => { const c = el('button', 'chip', p.name); c.title = p.note; c.onclick = () => useStart(p.id); row.append(c); return [p.id, c]; });
  sec.append(row);
  // (Random land: every control in every window set to a random value in its own range: sliders anywhere along them,
  // choices and switches picked at random, colours earthy (greens for grass); the map size and the stages' on/off
  // switches stay as they are)
  const rnd = el('button', 'chip', 'Random land'); rnd.title = 'Every setting at random (the map size and which stages are on stay as they are). Press again for another.';
  rnd.onclick = () => { randomAll(); };
  const show = el('button', 'chip', 'Slide show'); show.title = 'A new random land every few seconds, each framed in view when it is ready. Press again to stop (Copy keeps one you like).';
  const syncShow = () => { show.classList.toggle('on', slideshow); show.textContent = slideshow ? 'Stop slide show' : 'Slide show'; };
  show.onclick = () => { slideshow = !slideshow; clearTimeout(slideTimer); syncShow(); if (slideshow && !PL.running) randomAll(); };
  const rr = el('div', 'cw-row'); rr.append(rnd, show); sec.append(rr); syncShow();
  const note = el('div', 'cw-note'); sec.append(note);
  // (rate the land on screen; the rated lands; Random land leaning on them)
  const secR = el('div', 'cw-sec'); secR.append(el('div', 'cw-h', 'Rate this land'));
  const stars = starRow(), mine = el('button', 'chip', 'My ratings'), learn = el('button', 'chip', 'Random land learns'), said = el('div', 'cw-note');
  mine.title = 'The lands you rated, best first, each with a small picture and a button to bring it back.'; mine.onclick = () => menus.open('ratings', true);
  learn.title = 'On: half the time Random land makes a variation of a land you gave four or five stars (every slider nudged a little, new seeds; a five-star land twice as likely as a four-star one). The other half is a fresh random land, drawn again if it comes out nearer to a land you gave one or two stars than to any you liked. It switches itself on once ' + HANDFUL + ' lands are rated.';
  const syncLearn = () => { learn.classList.toggle('on', learnOn()); said.textContent = ratings.length + (ratings.length === 1 ? ' land rated.' : ' lands rated.') + (lastRandom && !startId ? ' This one: ' + (lastRandom === 'fresh' ? 'a fresh random land.' : lastRandom + '.') : ''); };
  learn.onclick = () => { try { localStorage.setItem('erosionlab.learn', learnOn() ? '0' : '1'); } catch (e) {} syncLearn(); };
  const rw = el('div', 'cw-row'); rw.append(mine, learn); secR.append(stars.el, rw, said);
  const sync = () => { chips.forEach(([id, c]) => c.classList.toggle('on', id === startId)); const p = PRESETS.find((q) => q.id === startId); note.textContent = p ? p.note : 'Your own settings.'; };
  const sec2 = el('div', 'cw-sec'); sec2.append(el('div', 'cw-h', 'These settings (copy to keep; paste and press Use)'));
  const ta = el('textarea'); ta.spellcheck = false; ta.rows = 6;
  const use = el('button', 'chip', 'Use'), cp = el('button', 'chip', 'Copy');
  use.onclick = () => { try { const v = JSON.parse(ta.value); S = asSaved(v); startId = ''; reframeNext = true; refreshAll(); changed(1); sync(); } catch (e) { ta.value = 'Could not read that: ' + e.message; } };
  cp.onclick = () => { ta.value = JSON.stringify(S); ta.select(); try { navigator.clipboard.writeText(ta.value); } catch (_) { /* selected for a manual copy */ } };
  const r2 = el('div', 'cw-row'); r2.append(cp, use); sec2.append(ta, r2);
  // (THE BAKE: the finished land as a land file, for the Real-time Ecosystem Lab and later the game; see landfile.js)
  const sec3 = el('div', 'cw-sec'); sec3.append(el('div', 'cw-h', 'Land file'));
  const bk = el('button', 'chip', 'Bake land file'), bkSaid = el('div', 'cw-note');
  bk.title = 'Saves the finished land on screen as one file for the Real-time Ecosystem Lab (and later the game): the heights, what each cell is (sea, sand, soil, rock, cliff, river, pond or lake), its slope, whether a big animal can walk it, how far it is to walk to fresh water, every tree (where, its kind, height and trunk) and every fallen boulder. Wait for the land to finish first. Best made on a computer at 1024 cells across.';
  bk.onclick = () => { if (PL.running) { bkSaid.textContent = 'Wait for the land to finish, then bake.'; return; }
    bkSaid.textContent = 'Baking…'; setTimeout(() => { try { const r = bakeLand(PL, S, { start: startId }); const a = el('a'); a.href = URL.createObjectURL(new Blob([r.buf])); a.download = r.name; document.body.append(a); a.click(); a.remove();
      bkSaid.textContent = 'Saved ' + r.name + ' (' + (r.buf.byteLength / 1e6).toFixed(1) + ' MB, ' + (r.land.trees.length / 4).toLocaleString() + ' trees).';
      // (the same file packed, a link to save it too: one click saves one file, so the browser never asks about several)
      packLand(r.buf).then((gz) => { const g = el('a'); g.href = URL.createObjectURL(new Blob([gz])); g.download = r.name + '.gz'; g.textContent = 'Save it packed too: ' + r.name + '.gz (' + (gz.byteLength / 1e6).toFixed(1) + ' MB)';
        g.title = 'The same land file gzipped, about a third of the size: the Real-time Ecosystem Lab and the game read either.'; bkSaid.append(el('br'), g); }).catch(() => {}); } catch (e) { bkSaid.textContent = 'Could not bake: ' + e.message; } }, 30); };
  const r3 = el('div', 'cw-row'); r3.append(bk); sec3.append(r3, bkSaid);
  body.append(sec, secR, sec2, sec3);
  refreshers.starts = () => { sync(); ta.value = JSON.stringify(S); stars.sync(); syncLearn(); };
}
function randomFill() {
  const hsl = (h, sat, l) => { const f = (n) => { const k = (n + h / 30) % 12, a = sat * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
  const R = Math.random;
  for (const [wid, w] of Object.entries(WIN)) for (const it of w.items) {
    const [k, , a, b, step] = it;
    // (the lean stays: at random it split the land in two; the size stays: every land the same width and height, framed alike)
    if (k === 'res' || k === 'world' || k === 'height' || k === 'view.exag' || k === 'rock.dip' || k === 'rock.dipDir') continue;
    // (no spikes on any random land: the limit stays on, at needles only)
    if (k === 'shapes.spikeOn') { set(k, true); continue; }
    // (the dark line under the cap is a tool, not for a finished land: never on a random one)
    if (k === 'view.underCap') { set(k, false); continue; }
    // (the sky, the far plain and the colour start's light and scrub stay as they are: off on every random land)
    if (COLOUR_KEYS.includes(k)) continue;
    if (k === 'shapes.spike' || k === 'shapes.spikeWidth') { set(k, 0); continue; }
    if (Array.isArray(a)) set(k, a[Math.floor(R() * a.length)]);
    else if (a === 'toggle') set(k, R() < 0.5);
    else if (a === 'seed') set(k, 1 + Math.floor(R() * 99999));
    else if (a === 'colour') set(k, /grass/i.test(k) ? hsl(70 + R() * 60, 0.2 + R() * 0.35, 0.2 + R() * 0.25) : hsl(R() * 45, 0.15 + R() * 0.45, 0.25 + R() * 0.45));
    // (no big crack patterns: a land split into great polygons never looks believable, so the cracks stay close-set:
    // CRACKS_MOST metres apart at the widest, whatever the slider's own range)
    else if (k === 'rock.jointSize') set(k, Math.round(a + R() * (CRACKS_MOST - a)));
    // (forms break into blocks on half the lands, and then into blocks big enough to show: four to eight cells across)
    else if (k === 'shapes.formBlock') set(k, R() < 0.5 ? 0 : Math.round((4 + 4 * R()) * S.world / S.res));
    // (the cap rock cut along joints on one land in three)
    else if (k === 'crumble.joints') set(k, R() < 0.67 ? 0 : Math.round(60 + 140 * R()));
    else if (typeof a === 'number' && typeof b === 'number') { const st = step || (b - a) / 100, v = a + Math.round(R() * (b - a) / st) * st; set(k, +v.toFixed(6)); }
  }
  // (and every crack cut into a slot all over the land, a paving of polygons or a field of pits, only where the cracks
  // are as close-set as a stone forest's, and then only half the time)
  if (S.weather.slotsEverywhere && (S.rock.jointSize > SLOTS_ALL_MOST || R() < 0.5)) S.weather.slotsEverywhere = false;
}
// RANDOM LAND, and what it learns from the ratings. The rule: with "Random land learns" on (and at least a handful of
// lands rated, one of them four stars or more), half the time the new land is a VARIATION of a land rated four or five
// stars (a five-star land twice as likely as a four-star one): that land with every slider nudged by up to an eighth
// of its range and new seeds. The other half is a fresh random land as before, but one that comes out nearer to a
// land rated one or two stars than to any rated four or five is thrown away and drawn again (six tries at most).
const CRACKS_MOST = 60, SLOTS_ALL_MOST = 35;
const COLOUR_KEYS = ['rock.tone', 'rock.vary', 'view.sky', 'view.skyCloud', 'view.skyCloudSize', 'view.skyHaze', 'view.farHaze', 'view.horizon', 'view.sunShadow', 'view.deepShade', 'view.bounce', 'view.plantReach', 'colour.scrub', 'view.grass', 'view.grassColour', 'colour.floraPatch'];
function randomAll() {
  const L = learnOn() ? learned(ratings) : null;
  lastRandom = 'fresh';
  if (L && L.ready && Math.random() < 0.5) {
    const from = pickLiked(L.liked), keep = { res: S.res, mode: S.view.mode };
    S = asSaved(vary(from.settings, RANGES)); S.res = keep.res; S.view.mode = keep.mode; S.shapes.spikeOn = true;
    lastRandom = 'a variation of a ' + from.stars + '-star land';
  } else {
    randomFill();
    if (L && L.ready) for (let t = 0; t < 6 && !keepFresh(S, L, RANGES); t++) randomFill();
  }
  startId = ''; reframeNext = true; refreshAll(); changed(1);
  if (refreshers.starts) refreshers.starts();
}
// ---- the ratings: stars on the land showing, kept in the browser with its settings and a small picture ----
let ratings = []; try { ratings = loadRatings(localStorage); } catch (e) { ratings = []; }
let lastRandom = '';
// (every control Random land sets, with its range: what a variation nudges and what two lands are compared by)
const RANGES = [];
for (const w of Object.values(WIN)) for (const [k, , a, b, step] of w.items) {
  if (k === 'res' || k === 'world' || k === 'height' || k === 'view.exag' || k === 'rock.dip' || k === 'rock.dipDir' || k.startsWith('shapes.spike') || COLOUR_KEYS.includes(k)) continue;
  RANGES.push(Array.isArray(a) ? { k, kind: 'choice' } : a === 'toggle' ? { k, kind: 'toggle' } : a === 'seed' ? { k, kind: 'seed' } : a === 'colour' ? { k, kind: 'colour' } : { k, kind: 'slider', a, b, step });
}
// ("Random land learns": on by itself once a handful of lands are rated, until switched by hand)
function learnOn() { let p = null; try { p = localStorage.getItem('erosionlab.learn'); } catch (e) {} return p === '1' || (p == null && ratings.length >= HANDFUL); }
function landName() { const p = PRESETS.find((q) => q.id === startId); return p ? p.name : 'Random land'; }
// (a small picture of the land as it is on screen: drawn afresh and copied in the same breath, before the canvas clears)
function thumb() {
  try { draw(); const c = document.createElement('canvas'); c.width = 192; c.height = 108; c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.6); } catch (e) { return ''; }
}
const starRows = [];
function rateLand(stars) {
  if (PL.running) return;                       // (only a finished land: its picture and its settings belong together)
  rate(ratings, { stars, name: landName(), settings: S, thumb: thumb() });
  let ok = true; try { ok = saveRatings(localStorage, ratings); } catch (e) { ok = false; }
  starRows.forEach((r) => r.sync(ok ? '' : 'Could not be saved in this browser.'));
  if (refreshers.ratings) refreshers.ratings();
  // (the slide show waits a moment longer on a land being rated)
  if (slideshow) { clearTimeout(slideTimer); slideTimer = setTimeout(() => { if (slideshow && !PL.running) randomAll(); }, (slideSecs + 6) * 1000); }
}
function starRow() {
  const row = el('div', 'el-stars'), stars = [], say = el('span', 'cw-note');
  for (let i = 1; i <= 5; i++) { const b = el('button', 'el-star', '\u2605'); b.title = i + (i === 1 ? ' star' : ' stars') + ': rate the land on screen. It is kept in this browser with all its settings (My ratings), and Random land can learn from it.'; b.setAttribute('aria-label', i + ' of 5 stars'); b.onclick = () => rateLand(i); stars.push(b); row.append(b); }
  row.append(say);
  const r = { el: row, sync: (msg) => { const n = starsOf(ratings, S); stars.forEach((b, i) => b.classList.toggle('on', i < n)); say.textContent = msg || (n ? n + ' of 5' : ''); } };
  starRows.push(r); r.sync(); return r;
}
function bringBack(row) {
  const keep = { res: S.res, mode: S.view.mode };
  S = asSaved(JSON.parse(JSON.stringify(row.settings))); S.res = keep.res; S.view.mode = keep.mode; startId = ''; reframeNext = true; refreshAll(); changed(1);
  if (refreshers.starts) refreshers.starts();
}
function buildRatings(body) {
  const sec = el('div', 'cw-sec'), head = el('div', 'cw-row'), list = el('div', 'el-rated'), note = el('div', 'cw-note');
  const cp = el('button', 'chip', 'Copy ratings'), clr = el('button', 'chip', 'Clear');
  cp.title = 'Every rated land, best first, as text on the clipboard: its stars, name, date and settings. Send it to have Random land tuned from it.';
  clr.title = 'Forget every rating kept in this browser. Asks first.';
  cp.onclick = () => { const t = ratingsText(ratings); try { navigator.clipboard.writeText(t); note.textContent = 'Copied ' + ratings.length + ' rated lands.'; } catch (_) { note.textContent = 'Could not copy here.'; } };
  clr.onclick = () => { if (!ratings.length || !window.confirm('Forget all ' + ratings.length + ' rated lands? This cannot be undone.')) return; ratings = []; try { saveRatings(localStorage, ratings); } catch (e) {} refreshers.ratings(); starRows.forEach((r) => r.sync()); };
  head.append(cp, clr); sec.append(head, note, list); body.append(sec);
  refreshers.ratings = () => {
    list.textContent = '';
    if (!ratings.length) { list.append(el('div', 'cw-note', 'No land rated yet. Give the land on screen one to five stars (Starts, or on screen during the slide show).')); return; }
    for (const r of sorted(ratings)) {
      const it = el('div', 'el-rated-row'), im = el('img'), tx = el('div', 'el-rated-tx'), back = el('button', 'chip', 'Bring back');
      im.src = r.thumb || ''; im.alt = ''; im.width = 96; im.height = 54;
      tx.append(el('div', 'el-rated-stars', '\u2605'.repeat(r.stars) + '\u2606'.repeat(5 - r.stars)), el('div', 'cw-note', r.name + ', ' + new Date(r.when).toLocaleDateString()));
      back.title = 'Make this land again from its kept settings.'; back.onclick = () => bringBack(r);
      it.append(im, tx, back); list.append(it);
    }
  };
  refreshers.ratings();
}
function useStart(id) {
  const keep = { res: S.res, view: { ...S.view } };
  S = settingsFor(id); startId = id; S.res = keep.res; S.view.mode = keep.view.mode;
  reframeNext = true;   // (framed when the new land is ready: starts differ in size, 2 km to 8 km)
  refreshAll(); changed(1);
}
function buildTimes(body) {
  const sec = el('div', 'cw-sec');
  const tbl = el('div', 'cw-sum'); tbl.id = 'times';
  const again = el('button', 'chip', 'Run again'), bench = el('button', 'chip', 'Time it (no drawing between)');
  again.onclick = () => changed(1);
  bench.onclick = () => { bench.textContent = 'Timing…'; setTimeout(() => { benchRun(); bench.textContent = 'Time it (no drawing between)'; }, 30); };
  const r = el('div', 'cw-row'); r.append(again, bench);
  sec.append(tbl, r, el('div', 'cw-note', 'Each stage\'s time is from its start to its end. A normal run draws the land between slices of work; "Time it" runs straight through, so its times are the work alone.'));
  body.append(sec);
}
function showTimes() {
  const T = PL.times, ms = (v) => v == null ? '…' : v < 1000 ? Math.round(v) + ' ms' : (v / 1000).toFixed(1) + ' s';
  for (const e of document.querySelectorAll('[data-time]')) { const s = +e.dataset.time; e.textContent = T[s] != null ? 'took ' + ms(T[s]) : PL.stage === s ? 'running…' : ''; }
  const t = document.getElementById('times'); if (!t) return;
  let html = '', tot = 0;
  for (let s = 1; s <= 9; s++) { tot += T[s] || 0; html += '<div>' + s + ' ' + STAGES[s] + ': <b>' + ms(T[s]) + '</b></div>'; }
  html += '<div>All: <b>' + ms(tot) + '</b> at ' + S.res + ' x ' + S.res + (lastBench ? ' (timed straight through)' : '') + '</div>';
  { const f = VW.flora(); if (f.on && !f.loading) html += '<div>Real trees: <b>' + (f.trees || 0).toLocaleString() + '</b> on the land, ' + (f.triangles || 0).toLocaleString() + ' triangles if all were in reach, ' + f.calls + ' draw calls</div>'; }
  { const r = VW.rough(); if (r.on) html += '<div>Rough rock: <b>' + r.triangles.toLocaleString() + '</b> triangles in ' + r.tiles + ' tiles near the camera (the land itself: ' + (2 * Math.min(S.res, 1024) ** 2).toLocaleString() + ')</div>'; }
  t.innerHTML = html;
}

// ---- running: a change re-runs from its stage (after a short pause, so a dragged slider doesn't restart every move) ----
let pendingFrom = 9, pendTimer = 0, lastBench = false, waiting = false;
function changed(stage) {
  // (the boulders' sliders: picked again from the fallen rock, no new run)
  if (stage === 'b') { if (!PL.running) PL.boulders(S); return; }
  if (stage === 't') { if (!PL.running) PL.trees(S); return; }
  if (!stage) return;
  pendingFrom = Math.min(pendingFrom, stage);
  clearTimeout(pendTimer); waiting = true;
  pendTimer = setTimeout(() => {
    waiting = false;
    const from = pendingFrom; pendingFrom = 9; lastBench = false;
    // (a run still before that stage will reach it with the new settings; otherwise start again from it)
    if (!(PL.running && PL.stage && PL.stage < from)) PL.start(S, from);
    if (menus.isOpen('starts')) refresh('starts');
  }, 120);
}
function benchRun() { PL.start(S, 1, { bench: true }); PL.pump(Infinity); lastBench = true; showTimes(); return { ...PL.times }; }

// ---- the camera: fly ----
const cam = { pos: [0, 0, 0], yaw: 0, pitch: 0 };
function homeCam() {
  // (a start can name its own home view: "Buttes in colour" is seen from the floor, as his photograph is taken; from
  // over a corner, ten kilometres off, its haze would wash the whole land out)
  const hp = PRESETS.find((q) => q.id === startId);
  if (hp && hp.home && S.world === hp.home.world) { cam.pos = [...hp.home.pos]; cam.yaw = hp.home.yaw; cam.pitch = hp.home.pitch; return; }
  const L = S.world, H = S.height * S.view.exag;
  // (from over one corner, the whole block in view, as his reference pictures are taken)
  // (aimed just below the middle of the block, from a distance that fits the whole block across the
  // screen whatever the land's width and height, so every land fills most of the view)
  const aspect = Math.max(0.5, innerWidth / Math.max(1, innerHeight)), fit = Math.max(1, 1.6 / aspect);
  const D = (0.8 * L + 0.5 * H) * fit, el = 35 * Math.PI / 180, ty = -H * 0.1;
  // (the aim a little toward the near corner: the near corner is closest, so it reaches lowest on screen)
  const tx = -0.2 * L, tz = 0.2 * L, a = D * Math.cos(el) / Math.SQRT2, h = ty + D * Math.sin(el);
  cam.pos = [tx - a, h, tz + a];
  const f = [a, -(h - ty), -a], fl = Math.hypot(f[0], f[2]);
  cam.yaw = Math.atan2(f[0], -f[2]); cam.pitch = Math.atan2(f[1], fl);
}
homeCam();
// ---- the camera's controls: orbit by default, fly beside it (orbit.js, the labs' camera; the choice at the foot of the
// master menu). Orbit turns round the point under the middle of the view: from a start's home view, round the middle of
// that view. The ground for it: the finished land's heights, drawn as tall as the view's height setting; past the land's
// edge, the edge's own height carried out (the far plain lies about there); on an island, never under the sea's top.
function groundAt(x, z) {
  const H = PL.K.hgt7, n = PL.K.n, L = S.world; if (!H || H.length !== n * n) return null;
  const u = Math.max(0, Math.min(n - 1, (x / L + 0.5) * n - 0.5)), v = Math.max(0, Math.min(n - 1, (z / L + 0.5) * n - 0.5));
  const i = Math.min(n - 2, Math.floor(u)), j = Math.min(n - 2, Math.floor(v)), a = u - i, b = v - j, k = j * n + i;
  const h = (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + n] * (1 - a) + H[k + n + 1] * a) * b;
  const sea = S.shapes.island && S.shapes.on && S.lakes.on ? S.lakes.sea || 0 : -Infinity;
  return Math.max(h, sea) * S.view.exag;
}
const CAM = makeCamera({
  canvas, cam, axes: 'gl', fov: () => 50 * Math.PI / 180, ground: groundAt, clear: 1.5, follow: false, store: 'erosionlab.camera', menus, hint: document.querySelector('.el-hint'),
  near: () => Math.max(3, S.world * 0.0004), far: () => S.world * 2.5, reach: () => Math.max(S.world * 0.3, Math.hypot(cam.pos[0], cam.pos[1], cam.pos[2])), speed: () => S.world * 0.12,
  fly: { fast: 4, wheel: () => S.world * 0.0006, pinch: () => S.world * 0.0012, slide: () => S.world * 0.0004, look: 0.004, lookY: -1, level: true },
});

// ---- the top strip: views, before/after ----
let mode = S.view.mode | 0, before = false;
const top = document.getElementById('views');
const viewChips = VIEWS.map((v, i) => { const c = el('button', 'chip', v); c.onclick = () => { mode = i; S.view.mode = i; syncTop(); }; top.append(c); return c; });
const ba = el('button', 'chip', 'Before'); ba.title = 'The land as stage 1 made it (before rivers, raindrops and crumbling)';
ba.onclick = () => { before = !before; syncTop(); }; top.append(ba);
const home = el('button', 'chip sub', 'Home view'); home.onclick = homeCam; top.append(home);
// (Watch it work: off, the land on screen stays as it was until a change has run all the way through, then switches
// once, so the before and after are easy to judge; on, every stage shows as it runs)
let watch = false, shownOnce = false;
try { watch = localStorage.getItem('erosionlab.watch') === '1'; } catch (e) {}
const wa = el('button', 'chip', 'Watch it work'); wa.title = 'On: see every stage as it runs. Off: the land on screen stays as it was until the change is finished, then switches once.';
const syncWatch = () => wa.classList.toggle('on', watch); syncWatch();
wa.onclick = () => { watch = !watch; syncWatch(); try { localStorage.setItem('erosionlab.watch', watch ? '1' : '0'); } catch (e) {} }; top.append(wa);
// (the stars on screen while the slide show runs: rate the land without opening a window)
const rateBar = starRow(); rateBar.el.classList.add('el-rate-screen'); rateBar.el.hidden = true; document.body.append(rateBar.el);
function syncTop() { viewChips.forEach((c, i) => c.classList.toggle('on', i === mode)); ba.classList.toggle('on', before); }
syncTop();

// ---- each frame: fly, a slice of the run, and draw ONLY WHEN SOMETHING CHANGED ----
// The land was drawn again every frame, sixty times a second, whether or not anything had moved: a million cells of
// mesh, the boulders and the trees, for a picture identical to the last (the graphics card ran flat out and the fans
// with it). Now each frame works out a "key" of everything the picture depends on (every setting, the camera, the
// view, the window's size, how far a run has got) and draws only if it differs from the key of the picture on screen.
// Standing still, nothing is drawn; the picture stays. `redraw` asks for one draw where the key cannot know (the
// window came back from behind another, the graphics card started afresh).
const status = document.getElementById('status');
let budget = 2e6, last = performance.now(), wasRunning = false;
let redraw = true, drawnKey = '', draws = 0;
const askDraw = () => { redraw = true; };
function drawKey() {
  return JSON.stringify(S) + '|' + cam.pos[0] + ',' + cam.pos[1] + ',' + cam.pos[2] + ',' + cam.yaw + ',' + cam.pitch + '|' + mode + (before ? 'b' : '') + '|' + innerWidth + 'x' + innerHeight + '@' + (devicePixelRatio || 1) + '|' + PL.version;
}
addEventListener('resize', askDraw); addEventListener('focus', askDraw); addEventListener('pageshow', askDraw);
document.addEventListener('visibilitychange', askDraw);
canvas.addEventListener('webglcontextrestored', askDraw);
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}
// (the bottom of the block: a fixed share of the land's height under zero, or lower where the land's edge goes lower,
// as a border that wears down can, so the sides always hang below the ground)
function blockFloor(out) {
  const isl = S.shapes.island && S.shapes.on, usual = (isl ? -0.25 : -0.12) * S.height;
  return out && out.edgeLow != null && out.edgeLow < usual ? out.edgeLow - 0.04 * S.height : usual;
}
// ("Buttes in colour": on when any of its controls is; then the floor's colour and height, read from the finished land
// once: the mean colour of the low gentle ground, for the warm light thrown back from it and the far plain; the land's
// edge, where the far plain lies)
const colourOn = () => !!(S.view.sky || S.view.horizon || S.view.sunShadow > 0 || S.view.deepShade > 0 || S.view.bounce > 0 || S.colour.scrub > 0 || S.view.farHaze > 0);
let floorOf = null, floorKey = null;
// (the small kinds laid round the camera with "Scrub": dry grass tufts and sage)
const COVER_KINDS = ['tuftDry', 'sagebrush', 'tuftDry'];
function floorInfo() {
  const A = PL.K.vegPx, H = PL.K.hgt7, N = PL.K.n;
  if (!A || !H || H.length !== N * N) return null;
  if (floorKey === A && floorOf && floorOf.v === PL.K.hgt7v) return floorOf;
  let e = 0, ne = 0; const rim = [];
  for (let i = 0; i < N; i += 4) { e += H[i] + H[(N - 1) * N + i] + H[i * N] + H[i * N + N - 1]; ne += 4; rim.push(H[i], H[(N - 1) * N + i], H[i * N], H[i * N + N - 1]); }
  // (the far plain's height, EROSION 7: low along the edge, where most of the edge stands at or above it (a sixth of it
  // lower), not its mean: at the mean, wherever the floor at the edge lay lower than the rest the plain stood above it as
  // a dark wall; the higher edge comes down to it in a slope of scree, view.js FAR_VS)
  rim.sort((a, b) => a - b); const low = rim[Math.floor(rim.length * 0.16)];
  // (an island's floor is its own low gentle land over the sea (EROSION 7), not the sea's bed at the map's edge)
  const isl = S.shapes.island && S.shapes.on && S.lakes.on, sea = S.lakes.sea || 0, lo = isl ? sea + 1.5 : -1e9;
  const edge = e / ne, top = isl ? sea + 40 : edge + 40; let r = 0, g = 0, b = 0, c = 0;
  for (let j = 2; j < N - 2; j += 7) for (let i = 2; i < N - 2; i += 7) { const k = j * N + i; if (H[k] > top || H[k] < lo || Math.abs(H[k + 1] - H[k - 1]) > 0.5 * S.world / N) continue; r += (A[k * 4] / 255) ** 2.2; g += (A[k * 4 + 1] / 255) ** 2.2; b += (A[k * 4 + 2] / 255) ** 2.2; c++; }
  floorKey = A; floorOf = { v: PL.K.hgt7v, y: isl ? edge : low, alb: c ? [r / c, g / c, b / c] : [0.2, 0.08, 0.04] };
  return floorOf;
}
function draw() {
  resize();
  const out = before ? PL.before() || PL.out() : PL.out();
  const L = S.world, aspect = canvas.width / canvas.height;
  const C4 = colourOn() && !before, F = C4 ? floorInfo() : null, isl = S.shapes.island && S.shapes.on;
  // (with the colour start's far plain the eye can stand at a person's height, so things a few metres off are not cut away;
  // and on any land, low over the ground, the nearest drawn distance comes in with the eye (island round three: walking
  // up a slope at a person's height the ground a few metres ahead was cut away, and the land below showed through it))
  let near = C4 ? 0.4 : L * 0.0008;
  if (!C4) { const H7 = PL.K.hgt7, n = PL.K.n; if (H7 && H7.length === n * n) { const i = Math.floor((cam.pos[0] / L + 0.5) * n), j = Math.floor((cam.pos[2] / L + 0.5) * n);
    if (i >= 0 && j >= 0 && i < n && j < n) { const above = cam.pos[1] - H7[j * n + i] * S.view.exag; if (above < near * 4) near = Math.max(0.3, Math.min(near, above * 0.35)); } } }
  const proj = perspective(50 * Math.PI / 180, aspect, near, C4 ? 160000 : L * 20), view = lookDir(cam.pos, cam.yaw, cam.pitch);
  const colour = C4 ? { sky: !!S.view.sky, skyCloud: S.view.skyCloud, skyCloudSize: S.view.skyCloudSize, skyHaze: S.view.skyHaze, farHaze: S.view.farHaze || 0, horizon: !!S.view.horizon,
    sunShadow: S.view.sunShadow || 0, deepShade: S.view.deepShade || 0, bounce: S.view.bounce || 0, scrub: S.colour.on && S.colour.flora ? S.colour.scrub || 0 : 0, grass: S.colour.on && S.colour.flora ? S.view.grass || 'off' : 'off', grassColour: S.view.grassColour === 'patches' || S.view.grassColour === 'lush' ? S.view.grassColour : 'even',
    floorAlb: F ? F.alb : null, floorY: F ? F.y : 0, seaY: isl && S.lakes.on ? S.lakes.sea || 0 : null, dip: F ? Math.atan2(Math.max(0, cam.pos[1] - F.y * S.view.exag), 60000) * 180 / Math.PI : 0,
    invRot: invert(mul(perspective(50 * Math.PI / 180, aspect, 1, 10), lookDir([0, 0, 0], cam.yaw, cam.pitch))) } : null;
  const az = S.view.sunAz * Math.PI / 180, elv = S.view.sunEl * Math.PI / 180;
  VW.render({ out, cam: { vp: mul(proj, view), eye: cam.pos }, mode, exag: S.view.exag, L, sun: [Math.cos(elv) * Math.cos(az), Math.sin(elv), Math.cos(elv) * Math.sin(az)],
    varyK: PL.K.varyK, lutC: PL.K.lutC, lutH: PL.K.lutH, lutZ: PL.K.lutZ, rockf: PL.K.rockf, faces: S.rock.on && S.colour.on, joints: S.view.cracks === false ? 0 : S.rock.joints, jointSize: S.rock.jointSize, rockSeed: S.rock.seed ?? S.shapes.seed, faceBands: S.colour.faceBands, showBoulders: S.crumble.on && S.crumble.boulders, showTrees: S.colour.on && S.colour.trees, blocks: S.view.cracks === false ? 0 : S.colour.blocks, blocky: !!S.crumble.blocky, hard: S.view.hardEdges || 0, rough: S.view.rough || 0, roughFine: S.view.roughFine || 'normal', wetFoot: isl ? S.view.wetFoot || 0 : 0, sea: isl ? (S.lakes.on ? S.lakes.sea : 0) : null, streaks: S.view.streaks || 0, contrast: S.view.contrast || 0, screeRough: S.view.screeRough || 0, moss: S.colour.on ? S.colour.mossUnder || 0 : 0, floraDeep: S.colour.floraDeep || 0, floraSit: !!S.colour.clingers, floraArm: S.view.floraClose === 'normal', slopeBeds: S.view.slopeBeds || 0, bedUneven: S.view.bedUneven || 0, flora: !!S.colour.flora, floraKinds: String(S.colour.floraKinds || '').split(',').filter(Boolean).slice(0, 16), floraReach: S.view.floraReach || 'normal', floraTint: [1 - 0.45 * (S.colour.floraDark || 0), 1 - 0.25 * (S.colour.floraDark || 0), 1 - 0.5 * (S.colour.floraDark || 0)],
    plants: S.colour.on ? S.colour.rockPlants || 0 : 0, green: [1, 3, 5].map((i) => parseInt(S.colour.grass.slice(i, i + 2), 16) / 255), bed: S.view.bedSteps || 0, snap: (S.crumble.joints || 0) > 0 && S.crumble.on && S.rock.on && S.rock.capOn !== false ? 1 : 0, bedBlock: (S.crumble.joints || 0) > 0 && S.crumble.on ? Math.max(S.rock.jointSize, 12) : (S.shapes.formBlock || 0) > 0 ? S.shapes.formBlock : S.rock.jointSize, exposure: S.view.exposure,
    // (a warm sun low down, whiter high up; lavender-blue haze; mist in the low ground; the cap's base for its shaded band)
    // (round 1's light where the warm light is off: a whiter sun, bluer-grey haze further out)
    sunCol: S.view.warm === false ? [1, 0.94, 0.84] : [1, 0.78 + 0.17 * Math.min(1, S.view.sunEl / 45), 0.56 + 0.32 * Math.min(1, S.view.sunEl / 45)],
    haze: S.view.warm === false ? [0.70, 0.77, 0.86] : [0.68, 0.70, 0.86], warm: S.view.warm !== false, softLines: S.view.softLines !== false, sideTex: S.view.sideTex !== false, softEdges: !!S.view.softEdges, facets: S.crumble.facets !== false,
    mist: S.view.mist || 0, sat: S.view.sat ?? 1, mistTop: (S.view.mistTop ?? 0.4) * S.height, capZ: S.view.underCap !== false && S.rock.on && S.rock.capOn !== false ? S.rock.cap * S.height : 0, hmin: isl ? -0.18 * S.height : 0, hmax: S.height, w: canvas.width, h: canvas.height, meshMax: phone ? 512 : 1024,
    floor: C4 && S.view.horizon && F ? F.y - 0.5 : blockFloor(out), strata: S.view.strata, colour, cover: C4 ? { kinds: COVER_KINDS, heights: COVER_KINDS.map((k) => FLORA_HEIGHT[k]) } : null, sunEl: S.view.sunEl, sunAz: S.view.sunAz, phone, time: fixedTime ?? performance.now() / 1000, floraFar: C4 ? S.view.plantReach || 0 : 0 });
}
// (the rivers' water moves, round two of the dinosaur island: while it is drawn and the eye is low enough to see it move,
// the land is drawn again about thirty times a second; high over the island, or with no rivers drawn, nothing moves and
// nothing is drawn, as before. fixedTime: the rigs hold the water still at one moment for their pictures)
let waterT = 0, fixedTime = null;
const waterMoving = () => !!(PL.K.riverOn && PL.K.riverTex && !PL.running && !before && (mode === 0 || mode === 1) && fixedTime == null && cam.pos[1] < (S.height * 1.6 + 300) * S.view.exag);
// (the wind, FLORA 7: while trees or grass are drawn and the eye is low enough to see them move, the land is drawn again
// about thirty times a second, as for the water; trees.js moves them)
const windMoving = () => !!(VW.flora().on && !PL.running && !before && (mode === 0 || mode === 1) && fixedTime == null && cam.pos[1] < (S.height * 1.6 + 300) * S.view.exag);
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if ((waterMoving() || windMoving()) && now - waterT > 33) { waterT = now; redraw = true; }
  CAM.update(dt);
  if (PL.running) {
    const N2 = S.res * S.res;
    if (dt > 0.075) budget *= 0.8; else if (dt < 0.05) budget *= 1.15;
    budget = Math.max(N2 * 0.5, Math.min(N2 * 300, budget));
    PL.pump(budget);
    if (!wasRunning) starRows.forEach((r) => r.el.classList.add('busy'));   // (no stars until the land is finished)
    wasRunning = true;
    status.textContent = runText();
    showTimes();
  } else if (wasRunning) {
    wasRunning = false; showTimes();
    const tot = Object.values(PL.times).reduce((a, b) => a + b, 0);
    status.textContent = 'Done: ' + S.res + ' x ' + S.res + ' in ' + (tot / 1000).toFixed(1) + ' s';
    for (const f of whenDone.splice(0)) f();
    shownOnce = true;
    starRows.forEach((r) => { r.el.classList.remove('busy'); r.sync(); });
    if (reframeNext) { reframeNext = false; homeCam(); }
    if (slideshow) { clearTimeout(slideTimer); slideTimer = setTimeout(() => { if (slideshow && !PL.running) randomAll(); }, slideSecs * 1000); }
  }
  // (while a change runs and Watch it work is off, the last finished land stays on screen: nothing is drawn, so the
  // canvas keeps its last picture; the very first run is always shown)
  if (rateBar.el.hidden === slideshow) rateBar.el.hidden = !slideshow;
  if ((PL.running || waiting) && !watch && shownOnce) { requestAnimationFrame(frame); return; }
  const key = drawKey();
  if (redraw || key !== drawnKey) { redraw = false; drawnKey = key; draw(); draws++; if (VW.rough().pending || VW.flora().loading || VW.sky().pending) redraw = true; }   // (the rough rock's tiles still being cut: draw again)
  requestAnimationFrame(frame);
}
function runText() {
  const o = PL.out(), s = PL.stage, lv = o.live || {};
  let t = 'Stage ' + s + ' of 9: ' + STAGES[s];
  if (s === 3 && lv.levels) t += ' (size ' + lv.n + ', ' + lv.level + ' of ' + lv.levels + (lv.steps ? ', step ' + (lv.step + 1) + ' of ' + lv.steps : '') + ')';
  if (s === 4 && lv.batches) t += ' (rain ' + lv.batch + ' of ' + lv.batches + ', step ' + (lv.step + 1) + ' of ' + lv.steps + ')';
  if ((s === 5 || s === 6) && lv.steps) t += ' (round ' + (lv.step + 1) + ' of ' + lv.steps + ')';
  return t + '…';
}
const whenDone = [];
document.getElementById('loading').remove();
PL.start(S, 1);
requestAnimationFrame(frame);

// ---- for the rigs (tests and pictures): the lab driven from outside ----
window.ERO = {
  get S() { return S; }, PL, G, cam, CAM, homeCam, STAGES, PRESETS, DEFAULTS,
  // settings changed (a patch laid over, or a start's id), run from `from`, resolved when done
  run(patch, from = 1) {
    if (typeof patch === 'string') { S = settingsFor(patch); startId = patch; } else if (patch) merge(S, patch);
    refreshAll(); lastBench = false; PL.start(S, from);
    return new Promise((res) => whenDone.push(() => res({ ...PL.times })));
  },
  // a start with a patch laid over, at the size now set, in one run
  runWith(id, patch, from = 1) {
    const res = S.res; S = settingsFor(id); startId = id; S.res = res; if (patch) merge(S, patch);
    refreshAll(); lastBench = false; PL.start(S, from);
    return new Promise((r) => whenDone.push(() => r({ ...PL.times })));
  },
  bench(patch) { if (patch) merge(S, patch); return benchRun(); },
  view(i, b = false) { mode = i; S.view.mode = i; before = b; syncTop(); },
  open(id, on = true) { menus.open(id, on); },
  rough() { return VW.rough(); },
  flora() { return VW.flora(); },
  sky() { return VW.sky(); },
  // (the cost of drawing one frame as it is now, in milliseconds: k frames drawn one after another, each finished)
  frameMs(k = 20) { const t0 = performance.now(); for (let i = 0; i < k; i++) { draw(); G.finish(); } return (performance.now() - t0) / k; },
  read: (name) => PL.read(name),
  // (the land file of the finished land, as base64, for the headless bake)
  bake() { const r = bakeLand(PL, S, { start: startId }); const u8 = new Uint8Array(r.buf); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return { name: r.name, bytes: u8.length, b64: btoa(s), counts: JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + new DataView(r.buf).getUint32(4, true)))).counts }; },
  drawNow: draw,
  // (the moment the rivers' water is drawn at, in seconds; null: the clock)
  time(t = null) { fixedTime = t; redraw = true; },
  water: () => VW.water(),
  // (how many times the land has been drawn: the rigs check that standing still draws nothing)
  get draws() { return draws; },
};

// ---- hover tips: every control's description shows as soon as the pointer rests on it (the browser's own tooltip only
// appears after holding still for a second or two, so it went unseen); on a touch screen, tapping a control's name shows it
{
  const tip = el('div', 'el-tip'); document.body.append(tip);
  let shown = null, timer = 0;
  const textOf = (t) => t.dataset.tip || '';
  const place = (x, y) => {
    const r = tip.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    let left = x + 14, top = y + 16;
    if (left + r.width > W - 8) left = Math.max(8, x - r.width - 10);
    if (top + r.height > H - 8) top = Math.max(8, y - r.height - 12);
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  };
  const show = (t, x, y) => { const s = textOf(t); if (!s) return; tip.textContent = s; tip.classList.add('on'); shown = t; place(x, y); };
  const hide = () => { clearTimeout(timer); tip.classList.remove('on'); shown = null; };
  // move each title into data-tip once, so the slow browser tooltip does not appear on top of ours
  const adopt = (root) => root.querySelectorAll('[title]').forEach((n) => { if (n.title) { n.dataset.tip = n.title; n.removeAttribute('title'); } });
  adopt(document); new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.title) { n.dataset.tip = n.title; n.removeAttribute('title'); } adopt(n); } })))
    .observe(document.body, { childList: true, subtree: true });
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const t = e.target.closest && e.target.closest('[data-tip]'); if (t === shown) return;
    clearTimeout(timer); if (!t) { hide(); return; }
    timer = setTimeout(() => show(t, e.clientX, e.clientY), 250);
  });
  document.addEventListener('pointermove', (e) => { if (shown && e.pointerType !== 'touch') place(e.clientX, e.clientY); });
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') { hide(); return; }
    const lab = e.target.closest && e.target.closest('.kl-label'); const t = lab && lab.closest('[data-tip]');
    if (t && t !== shown) show(t, e.clientX, e.clientY); else hide();
  });
}
