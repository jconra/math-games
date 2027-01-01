# The dinosaur island as one piece

`island.js` is the whole island: its ground, sea, rivers, plants, animals (the Real-time Ecosystem Lab's simulation in a worker), sky, daylight, night and sounds. Any page can load it into its own three.js scene and look at it with its own camera. The Dino Lab (`index.html`, `main.js`) is one such page, `try.html` a bare one, and both draw the same piece: a change here is in every page that uses it.

## Loading it

```js
import * as THREE from 'three';                       // 0.158, as the import map in try.html
import { makeIsland, prepare, setScene, LANDING } from '<labs/dino>/island.js?v=3';

prepare(THREE);                                       // first of all, before anything is drawn (see "The haze")
const { sun, hemi } = setScene(scene);                // at the start too: the haze and the two lights, both out until the island is shown
const isle = await makeIsland({ renderer, scene, camera, sun, hemi, tier: 'normal', gentle: true, hour: 8, person: true,
  eye, clearing: { ...LANDING[0], r: 12.5 }, onProgress: (share, words) => {} });
await isle.loaded;                                    // the plants and the animals are in, and everything is on the graphics card
```

| `makeIsland({ ... })` | |
|---|---|
| `renderer, scene, camera` | the page's own. The piece adds one group (`isle.group`) to the scene |
| `sun, hemi` | the lights from `setScene` (made for you if left out) |
| `tier` | `potato`, `normal` or `gaming`: a step for every dial. Left out: the dials as they stand |
| `gentle`, `ms` | made a piece at a time, `ms` (5) milliseconds of work a frame. False: all at once |
| `onProgress(share, words)` | how far it is, 0 to 1, and what it is doing |
| `kept` | what a page keeps from one visit to the next (`mathozoic-island/src/keeping.js`): `kept.flats` for the far animals' pictures. Left out: they are drawn |
| `eye` | a camera standing where the island is first seen from: the ground and plants round it are laid out ahead, and what cannot be seen from there goes to the graphics card some seconds after the rest. Left out: `camera` as it stands at the end of the loading |
| `hour` | the hour of the island's day to arrive at, 0 to 24. The day stands still there until the first `frame()`. Left out: sunrise, 6 |
| `clearing` | `{ x, z, y, r }`, see below |
| `saved` | what `isle.saved()` gave the last time: the same stumps, young trees at their ages, picked bushes and split boulders. Left out, or from another land: an island where nothing has been touched |
| `firstSight` | `{ heading, out, around }`: a door `out` metres from the clearing's middle, facing `heading`. The run's own family of plant eaters begins in plain sight of it and a few more families a walk off, see below (`around: false`: only the one at the door). Left out: the run begins as it always has |
| `loose` | `true`, or `{ glint, thick }`: stones, sticks and vines lie on the ground (see "What lies loose"). Left out: none, and nothing of them loaded. The Dino Lab's own page has none, and shows them with `?loose=1`; the try page has them, `?loose=0` takes them away |
| `gather` | `false`: no berry bushes and no boulders drawn (`near()` then hands out neither), and the plants stand as they did before slice 2. The Dino Lab's own page has it so, and shows them with `?gather=1` |
| `person` | true: leaves can make way before the eye (see `frame`). Must be asked for here |
| `settings` | the simulation's (`settingsWith({ seed })` from `labs/ecosystem-rt/settings.js`) |
| `worker` | false runs the simulation on the page itself, for films |
| `onTrouble(text)` | something could not be loaded, or the simulation stopped |
| `view`, `marks`, `onMessage`, `textured`, `start` | the lab's own: its switches, highlight and charts |

**How the loading goes.** `makeIsland` gives the island back when the long pieces are done; `isle.loaded` goes on in small ones. Measured on a desktop with a simple page drawing meanwhile (normal, three runs): 12 to 13 s in all and about 600 frames, of which 16 to 18 took longer than 50 ms. One is much the longest: 1.1 to 1.2 s near the start, while the plant library paints its leaves in one go (potato and gaming, one run each: 1.3 and 1.4 s). That piece is inside `labs/flora` and cannot be cut from here, so have nothing moving on the screen when `onProgress` says "Painting the leaves" at 3 to 5 %. The next longest is 0.2 to 0.27 s (0.3 to 0.4 s at potato and gaming), the rest below that. After `ready` the second island frame takes about 0.1 s, and then they are steady.

## Each frame

```js
camera.near = isle.nearFor(camera.position); camera.far = isle.far; camera.updateProjectionMatrix();
isle.frame(dt, { person: him });                      // dt in seconds; him: see below
renderer.toneMappingExposure = isle.exposure;
renderer.render(scene, camera);
```

- `isle.frame(dt, { person, shade })` draws nothing itself: it puts the animals, plants, ground, light, sky and sounds where they belong for the camera as it stands. `person: true` when the eye is the player's own, `person: [x, y, z]` (his chest) when the camera follows him: a leaf within 1.6 m of the eye (1.1 m with his own eyes), or in the way between the eye and him, draws in to its middle or its stalk till it is gone, and a trunk between the two goes away whole in a quarter of a second (`sight.js`), and an animal between the two, or round the eye, is seen through as quickly (`seethrough.js`: by its body as it is drawn, a box a bone; `mount`: the id of the one he rides, which stays once he is `seated`; of one that is his own far more is left), and with it whatever hangs on it: any mesh on one of its bones, or named in its body's `hung` (a Set, for what is drawn beside it: the loop of a rope); what somebody can sit on says so, `userData.sat = true`, and stays as it is while they sit there. `await isle.hangs(...objects)` before such things are first put on makes their programmes ahead, as they are and as glass. `isle.past(head, dir, want)` is how far behind his head a camera may stand before it is in one. What stands beside him or beyond him stays, the tree he is chopping too. A camera that follows him is also held 0.3 m over the water he wades in (`frame` moves `camera.position` up; place the camera anew each frame): a lake is drawn from above only. It should still keep out of the ground (`heightAt`). `shade` is the lab's own place for the shadows
- `isle.heightAt(x, z)` the drawn ground's height, the clearing in it; `isle.waterDepthAt(x, z)` how deep water stands over it, 0 on dry ground. y is up, metres, the island's middle at 0, 0
- `isle.near(x, z, r)` (a fourth word, `'animals'`: only those, and quickly) gives `{ animals, trunks, boulders, pieces, stumps, fallen, bushes, fences }` (and `loose`, see "What lies loose") within r metres (an animal as soon as half its length reaches so far). An animal: `id, kind, name, x, y, z, heading` (as `rotation.y`), `long`, `wide`, `half` (its body is a capsule: half this far each way along its heading, half `wide` round), `front` (its head and neck where they are now, bars of their own with the heights `from` and `top`), `doing` (words), `speed`, `young`, `swims`, `meat` (it eats meat), `air` (metres off the ground). A trunk: `id, x, z, r, kind, height, wood` (a young one also `young: true` and `grown`, 0 to 1). The rest: "What can be gathered", below
- `walk.js`: `step(x, z, dx, dz, things(isle.near(x, z, 4)))` is a step that slides along trunks, animals, boulders and what lies on the ground, and never ends inside one. A stump and a stone lower than 0.45 m never stop him dead: he is let round them
- `isle.hour`, `isle.exposure`, `isle.daylight`; `isle.pause(on)`; `isle.setSpeed(1)`; `isle.sound.setOn(v)`, `.setVolume(v)`; `isle.show(on)` the whole island in or out of sight; `isle.setTier(t)` a quality at once, by hand (the lab's buttons: it makes much again in one go)
- `isle.people([{ x, y, z }, ...])` before `frame`: where each person's feet are, each always at his own place in the list, `null` for one who is not out there. See "They notice you". Never called: the animals take no notice of anyone
- The animals neither flee from a person nor hunt him, and may walk up to him

## They notice you

A plant eater that is feeding, drinking or standing notices a person who comes near: it stops chewing, lifts its head, turns head and neck to his face and follows it a few seconds, then goes on with what it was at. It looks up again now and then while he stays, less each time.

- **Only drawn.** The simulation is not told, and no dice are thrown for it: a run is the same run, animal for animal, with a person there or not. What the simulation has the animal do always comes first: a walk, a fright or lying down ends the look, a sleeping animal sleeps on. It never moves off because of a person and never turns its body round to him
- **`notice.js`** says who looks, when and for how long (plain JavaScript, no three.js). The urge to look grows by how near he is, how fast he comes, how long the animal is and how watchful this one is, all of it gradual; the first over the line lifts its head, and two never lift theirs together. All its numbers are in `LOOK`: stand-ins until the game's maker has chosen
- **`keepclear.js`** turns the neck: `hold(..., look)` shares the turn over the head and every neck joint (`TURN`: how much each may take, how far in all, how fast), after the clip and before the neck is held clear of the ground. A person further round than the neck goes is looked at as far as it goes, and one right behind is not looked round at
- The dial `looks`: at 0 nothing here runs. With nobody within reach it costs a few sums an animal
- Meat eaters, swimmers, fliers and the small mammal take no notice

## The clearing

`clearing: { x, z, y, r }`. No plant stands within r + 1.5 m. The ground is drawn at y at distance r (the drawn edge is within 0.1 mm of it), 0.35 m lower inside r - 0.5, and back at the land's own height at r + 4. No animal walks inside r + 1: the simulation itself has it as ground nobody enters. The land file is not changed, and with no clearing asked for everything is as it was. It is set for the whole of a run. `LANDING` holds every place on the island where the lab may land, each with the way its door looks.

**Where the lab may land** is found by rule and kept in `LANDING` (`clearing.js`); no page searches. The rule is `PLACE` (level, wooded, water near, no cliff or sea close by), a little wider for all but the first three (`WIDER`), at least 250 m from one to the next. `landing.js`, which no page loads, then asks of each place whether it is a good one to begin in: a door that looks out on open ground and sky with a herd in sight, not on a hillside or a wall of leaves (`VIEW`), and thin trees, a boulder and berries within a short walk (`START`). `node labs/dino/tools/landings.mjs` prints the list with its measures, and a test finds it again.

- **The list only grows at its end**: a saved game keeps its place's number, and the berries round each are laid by it
- **`lacks: 'boulder'`** marks the places on the high plateau, where there is no boulder within a walk: they can be asked for, and no new game is sent there

## The first sight

`firstSight: { heading, out }` (with a `clearing`). When the door opens, dinosaurs are there. `firstsight.js` goes over the ground before the door and picks spots a grown one can be seen on, past the ground, trunks, bushes and boulders as they stand at this quality: the first whole and nearly straight ahead, so a phone held upright has it too, the rest about it. The simulation then sets its own family of that kind down on them as the run starts (`labs/ecosystem-rt/firstherd.js`, `settings.world.first`): the very animals it would have had, no more and no fewer, no dice drawn. From then on nothing holds them: they feed, and move on when they like: most leave their spot after ten minutes to half an hour, and through the first day they stay within about 45 m of the door (three starts at three landing places).

- **Which kind and how near** is one value, `FIRST` in `firstsight.js`: a stand-in until the game's maker has chosen. `SIGHT` beside it has the rest of the rule.
- The run begins only when the plants are in (the rule has to know where they stand), and the herd's bodies are made while the page still waits, so the island's first frame is no longer than without them.
- Animals are not in `isle.saved()`. The same `firstSight` on the next load begins the same run, and it is run on to the hour asked for, so on the first day the herd is where it would have wandered to by then.
- `isle.herd`: `{ kind, spots: [[x, z, h], ...], seen }`, or null. Nothing found to stand on: no spots, and the run begins as it always has.

**A few more families near** ("a few more plant-eating families begin near the lab"). Beside the herd at the door the run's other families of plant eaters begin nearer too, each a kind of its own, some a minute's walk off, some three, all the way round: `AROUND` in `firstsight.js` (how many, how far, which way round: stand-ins).

- **Room to sleep**: in a run with a `clearing` whatever lies down to sleep walks to the nearest place first where it is clear of the next one from nose to tail (`labs/ecosystem-rt/behaviour.js` `toBed`; `tests/bed.test.mjs`).
- **Which kind goes where** the simulation says (`labs/ecosystem-rt/firstherd.js` `setDownNear`, `settings.world.near`): every piece of ground that way is weighed for each kind, by its own food there, the way to water, room to stand and how near the run's hunters begin; the best is taken first. No dice, no page work: it is done in the worker, in about a tenth of a second
- A family the dice have put as near as that stays where it is, and counts as one of them. Where nothing fits, there is one family fewer
- No animal more or fewer, and nothing holds them there: from the first tick they live as every other animal does

## What the page must do, because one page has one renderer, one sun and one camera

- **The renderer** is the page's: this piece sets nothing on it. It should have `toneMapping = ACESFilmicToneMapping`, `shadowMap.enabled = true` (unless there are to be no shadows at all), `shadowMap.type = PCFSoftShadowMap`. `isle.exposure` is the exposure for the hour: set it each frame outdoors; indoors use your own
- **The sun** is one directional light, from the sun by day and the moon by night, 600 m off. `frame()` sets its colour, strength, place and shadow box: 60 m each way round the ground under the eye, moved by whole dots of the shadow picture so still shadows do not crawl. A building in the clearing is wholly in it while the eye is within 60 m less its half width of its middle (about 47 m for the lab). Meshes of the page that cast and receive need only `castShadow` and `receiveShadow`. Outdoors the shadow picture must be drawn every frame: `renderer.shadowMap.autoUpdate = true`. The trees cast none, as in the lab: only the animals, the boulders and the page's own things do. Any other light in the scene lights the island's ground and animals too: put it out by strength 0, not by taking it from the scene (that makes every material again)
- **The haze.** `prepare(THREE)` rewrites three.js's own fog and tone lines for every material in the page. Call it before the first thing is drawn or compiled; materials made before it, but not yet drawn, are right. One drawn before it has no haze ever after (checked with the station's kit materials). Until the island's first `frame()` the haze and the lifted shade are nothing, and rooms come out dot for dot as without it. After it, they stay as last set while you are indoors: at room distances the haze is nothing, and the dark end is a little lighter
- **Drawing the scene into an off-screen picture** (bloom, a mirror, a room's picture of itself): `prepare` first, as always, and no guard is needed in any material. three.js gives such a picture no tone curve: it holds the light itself, haze laid in. So the picture must hold light over 1 (`type: HalfFloatType`), want smooth edges of its own (`samples: 4`), and the page's last pass must do the tone curve, with `renderer.toneMapping` and `isle.exposure` as they are. Give that pass's uniforms to `airOn(uniforms)` (`island.js` exports it) or the dark end is not lifted and the woods come out darker. Done so, the picture comes out as the straight one near by (one dot in a hundred differs by more than 8 of 255). Land some kilometres off is a little lighter, for its haze is laid in before the curve and not after. With the eye under the sea the blue is plainly brighter, for the sea sets it in the screen's own numbers: draw straight to the screen there
- **The scene.** `scene.fog` must be there from the start (`setScene`). Under the sea the island sets `scene.background`, and clears it above, so keep it null outdoors
- **Near and far.** The sky is at 30,000 m: far is `isle.far`, 40,000. `isle.nearFor(eye)` is 0.1 m for an eye under 5 m over the ground, and a fiftieth of its height above that. A near of 0.1 is fine for the island outdoors: nothing flickers in patches, neither ground, sea nor far plants. Against a near of 10 m, one dot of the screen in 900 to 3,000 comes out otherwise, single dots at the edges of plants some hundreds of metres off and more; with 0.05 about twice as many. Use 0.05 only inside the rooms, and `nearFor` once outdoors
- **Sharpness** is the page's: listen for the `sharpness` dial, `isle.dials.on('sharpness', (v) => renderer.setPixelRatio(Math.min(devicePixelRatio, v)))`
- **Sound** plays from the first touch or key on

## The dials

`isle.dials` (`dials.js`), the same shape as the holograms' (`labs/holo-ui/dials.js`): `DIALS[name]` is `{ name, label, about, steps, step, value, set(step) }`, the lowest step first; `on(name, fn)` listens; `ORDER` is what to give up first, what is missed least at its head: a judgement of looks, not a measured order of cost (on the desktop it was tried on, no single dial moved a frame by more than about 1 ms); `setTier(tier)` sets one step for each. The island works at step 0 of all of them. The first time a dial is turned to a step the page has not drawn yet, that one frame can be long (on a desktop 0.05 to 0.45 s: shadows off, the finest plants, bark and soil are the longest); after that it is not. No turn makes a plant pop: grass sinks and grows again, far plants sink, trees change over a kind a frame.

| dial | steps | potato, normal, gaming |
|---|---|---|
| `sharpness` resolution | 0.75x, 1x, 1.5x, 2x | 1x, 1.5x, 2x |
| `shadows` shadows | off, soft, sharp | off, soft, sharp |
| `reach` how far plants show | near, further, all | all, all, all |
| `plants` plants, how fine | simple, fine, finest | simple, fine, finest |
| `undergrowth` plants between the trees | a few, all | a few, all, all |
| `boulders` boulders | near, further, far, furthest | further, far, furthest |
| `grass` grass | none, near, far and thick | none, near, far and thick |
| `bark` bark | plain, lit, deep | plain, lit, deep |
| `animals` animals drawn in full | a handful, few, some, many | few, some, many |
| `ground` shape of the ground | rough, fine, fine and further | rough, fine, fine and further |
| `soil` ground close up | plain, fine, deep | plain, fine, deep |
| `water` sea, rivers and lakes | plain, mirrors the hills, finest | plain, mirrors the hills, finest |
| `clouds` clouds | none, clouds | clouds, clouds, clouds |
| `looks` animals that look up at you | off, a few at once, all | a few at once, all, all |

## What can be gathered

Nothing here knows about questions or carrying: a call does the thing on the island and says when it is done. `near()` names what stands there. An `id` is the thing's number in the land file (a bush's: its square's), so it is the same on every load, at every quality and with any clearing.

| | |
|---|---|
| `isle.fell(id, [dx, dz])` | fells a tree (one with `wood: true`) that way, any length. `null`: no such tree standing, or it gives no wood |
| `isle.split(id)` | splits a boulder. `null`: no such boulder |
| `isle.pick(id)` | picks a berry bush bare. `null`: no such bush, or it carries none now. Else `{ id, x, y, z, height }` |
| `isle.clearFallen(id, secs)` | takes away the tree that lies there, or the pieces of the stone: it thins out as it settles into the ground, over `secs` (1.8). A promise, done when it is gone. `null`: nothing lies there |
| `isle.clear.stump(id)`, `.cut(x, z, r)`, `.stems(id)` | the ground cleared for good: a felled tree's stump sinks and never grows again; the bushes, ferns and grass in a ring of `r` metres go down (`{ n, tufts, high }`, what was there); a clump of stems that gives no wood goes. In `isle.saved()` as `gone` and `cut` |
| `isle.waterAt(x, z, reach)` | the water at a point, or the nearest within `reach` metres (0): `{ fresh, kind, depth, level, x, z }`, `kind` `'river'`, `'lake'` or `'sea'`. `null`: dry |
| `isle.saved()` | small plain data for `makeIsland({ saved })`: `{ v, land, trees, bushes, rocks }`, about 14 letters a tree |

```js
// a tree
const t = isle.near(x, z, 3).trunks.find((q) => q.wood), h = isle.fell(t.id, [t.x - x, t.z - z]);
await h.hit;                               // it strikes the ground
const lies = await h.down;                 // it lies still: { from, to, r0, r1, long }: the middle of its butt and of its top as [x, y, z], their half widths
await isle.clearFallen(h.id);              // taken away; the stump stays
// a boulder
const s = isle.split(isle.near(x, z, 3).boulders[0].id), pieces = await s.down;   // [{ x, y, z, r, top, height }], each where it lies
await isle.clearFallen(s.id);
// berries
const b = isle.near(x, z, 3).bushes.find((q) => q.berries); if (b) isle.pick(b.id);
// water: is there fresh water within a step of him?
const w = isle.waterAt(x, z, 1.5); if (w && w.fresh) fill();
// kept for the next time
localStorage.setItem('island', JSON.stringify(isle.saved()));
```

- **What gives wood**: the fig, the three tall trees, the crowned one and both palms (`gather.js` `WOOD`), grown. Bamboo, bananas, tree ferns, cycads and horsetails stand in the way and cannot be felled; nor can a young tree
- **The notch while it is chopped** (optional): `const s = isle.felled.spotOf(n), O = isle.felled.cutOf(s.kind, s.hi).open(s, b)`, `n` the tree's number and `b` the bearing the axe comes from (0 is +z, a quarter turn +x). `O.cut(depth, tall)` in metres cuts it into the trunk (`notch.js`); `O.close()` heals it. Fell the tree and the notch goes over with the trunk, its floor the stump's own top. `isle.felled.upOf(s)`: metres from its foot to the cut. A tree on a steep bank is cut higher (`s.hi`, `cut.js` `stepsUp`), or its whole stump lay under the bank
- **Ivy** lies along the bark from the ground up (`cut.js` `hugFoot`), so nothing of it stands off a cut trunk
- **Something put down among the leaves**: `isle.plants.flora.setLies(x, y, z, near)`, the way there from the eye and how much room it has, metres (0: none): the leaves between make way, as they do for a person. One place at a time
- **A bush's berries** hang on its near leaves and go with them where they make way (`berries.js`); picked, they go a few at a time, each as its light lifts off
- **`near().stumps`**: `id` (the tree's), `kind, x, z, r, height, top`. **`fallen`**: a tree lying felled: `id, kind, x, z, r, heading, half, from, to, top`. **`bushes`**: `id, x, y, z, height, r, berries` (true: ripe ones now); a person walks through a bush. **`boulders`**: `id, x, z, r, heading, half` (as an animal's: a capsule along its longer side), `height` over the ground, `top` in the world, `size` (its length), `low`. **`pieces`**: of a stone just split: `id` (the stone's), `x, z, r, top, height, low`
- **The handles** also carry `id`, `state` and `gone` (a promise); a tree's `kind, height, x, z, way, lies`, a stone's `x, z, size, height, pieces`. `state`: `falling`, `landing`, `down`, `going`, `gone`; a stone's begins with `breaking`
- **How long things take** is in one place, `gather.js` `DAYS`, in days of the island (30 minutes of play each): a stump stands an eighth of a day before a shoot shows; a tree is grown again 2 days after it was felled (about an hour of play: the game's maker's choice); berries are back after 1 (a stand-in). A split boulder is gone for good
- **The clock** is the island's own, and stands still while it is paused; what is saved is how long ago each thing was done. A tree that is felled and never taken away goes when its shoot comes up
- **Where the bushes are**: `jungle.js` `BERRY`: in the lowland woods one thicket to about 34 m, and five round each of the first three landing places, and round whichever other one the lab stands at, 24 to 75 m off, on ground that can be walked. Never in a clearing
- **The boulders** are the land file's, where they were always (the animals have gone round them all along; after one is split they still go round where it stood). `?berries=2` or `3` in the address shows the two other bushes that were tried

## What somebody planted

`isle.planted` (`planted.js`): berry bushes and fruit trees put in the ground by a page, and from then on the island's own plants. They come up out of dug earth and go through the plant library's own shapes for
their age, as the young tree on a stump does (`felled.js`), and once grown the forest draws them, near and far. All by the island's clock, in its save, also while you are away.

- `put('bush' | 'tree', x, z)` -> its id, or null; `can(x, z)` '' or why nothing grows there; `take(id)`; `near(x, z, r)`, `list()`, `get(id)`: `{ id, what, x, y, z, height, r, grown, ripe, days }` (days: till it bears);
  `pick(id)` a tree's ripe fruit -> where each bunch hung (a bush: `isle.pick`, as any); `age(id, days)` for trying: as if planted so long ago. `isle.near()` has them as `planted`
- How long: `gather.js` `DAYS` `bush`, `tree`, `fruit`, `berries`. How they are saved: `sown`. Their numbers begin at a million (`SOWN`), so none is mistaken for one of the land file's
- The fruit tree is the island's fig kept as small as an orchard's, and bears on its trunk and big limbs as a sycamore fig does: within reach of somebody on foot
- The dug earth round each and the fruit are `plantedwork.js`, one mesh each for all; from how far off they are drawn is the dial `garden`. What is stored for it: spare copies in `plants.js` `ROOM` (160 bushes, 40 trees)
- The animals of the run don't know them: nothing eats a garden, fenced or not

## Where ore is dug

Seventeen low outcrops of the island's own rock with a seam along the face: seven of iron, five of copper, five of sulfur (`ore.js` `SITES`, found by the rule in `tools/ore_sites.mjs`). From every place a new game may land there is iron 150 to 330 metres' walk off, copper further and sulfur further still. They are there unless `makeIsland({ ore: false })`.

| | |
|---|---|
| `isle.site(id)` | `{ id, ore ('iron', 'copper', 'sulfur'), gives ('ore', 'copperore', 'sulfur'), left, holds, share, x, z, y, heading, long, face(b, y) }`: `x, z` the middle of the rock behind the spot where the seam is being dug, `y` the seam's height there, `heading` the way the face looks, `face`: how far out of that middle the rock stands on bearing `b` at the world's height `y`. `null`: no such place |
| `isle.sites`, `near().sites` | all of them; those within `r` |
| `isle.dig(id, n)` | takes `n` pieces out: how many there were to take. The seam is eaten back along the face so much further, over half a second. It never grows back |

- Each one's middle stone is a boulder of the land file (so the animals of the run have always gone round it); the others are of the same make and stand after the land's own in `L.boulders`. The run is told of them (`settings.world.stones`). `near().boulders` has them all, with `site`: the id; they do not split
- Nothing grows in the stones nor before the face (`L.bare`, `rock.js` `inStone`)
- What is dug is in `isle.saved().ore`. The look is `orework.js` (`TONE`: every colour); the stones are drawn, rise and grow finer with the boulders' own dial

## Fish

The simulation keeps the fish of every 20 m of river, lake and inshore sea (`labs/ecosystem-rt/world.js`, `w.amt[FISH]`); its fishing animals live on them. `fishing.js` asks and takes by a message (`fish`: the run is often in a
worker; `labs/ecosystem-rt/fishing.js` answers), so everything here is what is known just now:

| call | what it does |
|---|---|
| `isle.fish.at(x, z)` | how many whole fish may be taken there; `null` while nobody knows yet (it asks, and asks again every few seconds while you go on asking) |
| `isle.fish.take(x, z)` | one is out of that water; false if there was none. Half of what that water can hold is always left to the animals (`KEEP`) |
| `isle.fish.saved()`, `restore(list)` | the water somebody fished in, and how much is left there; the page keeps it, for the run itself begins anew with each visit |

## What lies loose

Stones, sticks and vines lie on the ground, to be picked up: `makeIsland({ loose: true })`, or `{ glint, thick }`. Left out, nothing of it is loaded and the island is as it was. They are not in the person's way and `walk.js` never hears of them.

| | |
|---|---|
| `isle.near(x, z, r).loose` | what lies within r metres, nearest first: `{ id, kind, x, y, z, size, turn, shape, of, wet, high }`. `kind` `'stone'`, `'stick'` or `'vine'`; `size` its longest way in metres; `turn` its heading (radians); `shape` which of its kind's shapes; `of` the tree a stick or a hung vine is from; `high` how far its top stands over the ground |
| `isle.take(id, { secs })` | takes it: it thins out over `secs` (0.35; 0: at once). Gives its shape and its place, as below, with `gone`, a promise. `null`: no such thing lies there |
| `isle.loose.shape(id)` | the thing as it lies: `{ id, kind, size, at, pos, nor, idx, lines }`. `at` its middle in the world; `pos`, `nor`, `idx` its triangles and `lines` its edges (pairs of points), in metres round `at`, already turned and sloped as it lies: a wire figure is `LineSegments` of `lines` at `at` |
| `isle.loose.glint = true` | a band of light runs over each thing near the eye every few seconds, each in its own time, and a spark stands over it, seen through leaves close over the thing and hidden by whatever stands more than 2 m before it (an animal, a trunk) |
| `isle.loose.bar((x, z, r) => bool)` | tell it of what you build: nothing lies and nothing comes back where one of these says something stands (fences and `isle.build`'s buildings it knows by itself). What lay there before stays until you have gone. Gives a call that takes it away again |
| `isle.loose.show(on)`, `.near(...)`, `.setThick(table)`, `.thick` | in or out of sight; the same list alone; how thick they lie, changed as it runs |

```js
const t = isle.near(me.x, me.z, 1.6).loose[0], h = t && isle.take(t.id);   // { kind: 'stone', at, lines, ... }
if (h) { beam(h.lines, h.at); await h.gone; pack.add(h.kind); }
```

- **Where they lie** is worked out, not kept, from the land file as it is with no clearing cut: the same things in the same places on every load, at every quality and with any clearing (what falls in the clearing is left out). An `id` stays a thing's own. Stones lie where stone is: on bare rock, below cliffs, on scree, in stream beds and on banks, round boulders, a few in soil. Sticks lie under the trees that give wood, more under a big one, in that tree's own bark. Vines lie under trees that carry them and trail in damp woods. Hardly any lie under the leaves of ferns, bushes and seedlings, where nobody would see them. Nothing lies in water deeper than a person wades, on ground too steep to hold it, inside a trunk or a boulder, or where nobody can walk to
- **Taken** things are in `isle.saved()` (`loose`, only once something has been taken; about 10 letters each). A stone stays gone; a stick or a vine lies where it lay again after 3 days (`gather.js` `DAYS`; the game's maker: "sticks and vines come back after a few days, stones never do"), not while you are near enough to see it come (`loose.js` `laysOut`). An older save opens as ever
- **Drawn** in one draw a kind and one for the soft shade under them all, near the eye only, and never seen to come: they rise out of the ground with the grass (`reach.js`). Its two dials are `BUILT` in `dials.js`: `loose` (how far off they are drawn, and how round) and `looseGlint`
- **Stand-ins**, each in one place: how thick each kind lies on each ground (`loose.js` `THICK`), how big each is (`SIZE`: stones from a fist to a head, larger ones under cliffs, smaller in streams), how deep the water may be (`WADE`), how many days until one comes back (`gather.js` `DAYS`: a stick or a vine 3, a stone never), the glint's pace, colour and reach (`loosework.js` `GLINT`)

## Fences

A fence, put up a piece at a time along a line of points. The posts stand exactly where the plan in light draws them (`labs/holo-ui/logic.js` `postsAlong`, the one sum). Until a piece is built nothing of it is drawn, and until a line is laid none of the code that draws fences is loaded.

```js
const id = isle.fence.lay({ points: [[x, z], ...], closed: true, gates: [[4, 2]], look: 'palisade' });   // a gate at bay 4, two bays wide (or 4 by itself: one); the line is known; nothing stands
isle.fence.build(ids);  isle.fence.takeDown(ids);  isle.fence.remake(ids, 'stone');          // pieces go up and come down, any of them, in any order; or are made of something else where they stand
isle.fence.open(pieceId, [me.x, me.z]);  isle.fence.shut(pieceId);     // a gate; it opens away from who stands there
isle.fence.hurt(pieceId, n, { wait });  isle.fence.hurts();          // so much taken off a piece (n under 0: mended; wait: seen so many seconds later) -> { id, left, of } or null; at 0 left whoever struck it takes it down. All that are hurt: [{ id, left, of, look, gate, a, b }]. How much each has: fence.js STRONG. In the save
isle.fence.also.push((x, z, r) => shapes);     // what the page itself has standing where no fence may go (a rope bridge's ends): each { id, x, z, r, half, heading } or { id, x, z, r }
```

- **`plan(run)`**: what a line would make, nothing kept: `{ posts, pieces }`. **`run(id)`**: a laid one with its pieces, **`runs()`** the ids, **`forget(id)`** lets one go of which nothing stands
- **A piece**: `id` (`'f1.12'`), `n` along the line, `a` and `b` (the feet of its two posts, `[x, y, z]`), `gate`, `built`, `open`, and `ok`, `why`, `ids`: whether it can stand there; what is against it (`'water'` over the knee, `'cliff'`, `'tree'`, `'boulder'`, `'lab'`, `'edge'`); and the trees and boulders in its way, named as `near()` names them, for the game to have cleared with `fell` and `split`. `build` builds what it is told: whether a piece that is not `ok` may be asked for is the game's rule
- **What stands in the way of a person**: `near(x, z, r).fences`; hand it on, `things({ ...near, fences })` in `walk.js`. An open gate is its two posts and its leaf, where the leaf is drawn
- **Its looks** (`fence.js` `LOOKS`): `palisade`, a wall of whole logs cut to points, nine to a piece, what a fence is when nobody says; `stone`, big stones laid dry with a tall one stood on end where two pieces meet (`stonework.js`: where each stone lies and how big it is by the Stone Lab's `stonewall.js`, each then made fat and round, small ones wedged between, moss at the foot; made when `prepare('stone')` or a plan first asks; `WAYS` there are three ways to lay them, `way(w)` or `?stones=` changes it); `iron`, posts and upright bars of forged iron, two flat bars through them, seen through (`seen`); `rails` and `wattle`, the first two, for old saves and this lab. All of them go into the same two meshes
- **Nothing grows where it stands**, nor in a gateway: ferns, bushes and grass sink as a piece is set down on them (`plants.keepOff`), a stump there stays a stump (`felled.held`); the ground is planted again once the fence is gone and you are far off
- **A gate and who is in it**: `bodies = (piece) => [[x, z, r], ...]`, set by a page, stops a leaf before anybody; `inWay(id, to, x, z, r)` says whether they are
- **The animals** are kept out by the simulation itself (`labs/ecosystem-rt/fence.js`): they walk along it, their way-finding goes round it and through what is open. `STOPS` there says whom a wood fence stops: everybody on foot. Fliers go over
- **An animal inside a ring as it closes** stays inside, and lives as long as there is water and food in there. An open gate two pieces wide lets everybody out; one a single piece wide only the small and the middling. If the ring is round the lab and animals mind people (below), it walks along the wall and leaves by the first way out on its own feet; one in a ring elsewhere only finds it by chance
- **Saved** with everything else by `isle.saved()`; a save from before there were fences opens as ever, and one without a fence says nothing of fences
- **Stand-ins**, each in one place: which look when nobody says, and how high each is (`fence.js` `LOOK`, `LOOKS`); a gate's width (`GATE`); where a piece cannot stand (`GROUND`); whom it stops (`STOPS`)
- **Its two dials** are `BUILT` in `dials.js`: `fenceFine` (how much rope, bark and roundness close by) and `fenceFull` (how far off a fence is drawn so). They stand apart from `DIALS` because every entry there must be in the game's own table: a game that builds fences hands these two to its governor as well

## Taming

Feeding a plant eater until it trusts you. The rules, and every number of them, are the simulation's (`labs/ecosystem-rt/tame.js`, its one table `tamerules.js` `TAME`); `isle.tame` tells it who stands where and what is held out, and draws what the animal does about it: its head to the hand, the chewing, the berries, the trough. The island must be told of people each frame (`isle.people([...])`, as for "They notice you"). Until the first call here nothing of this runs, and a run with nobody offering food is the same run as ever, number for number.

| | |
|---|---|
| `isle.tame.offers(x, z, r)` | who near there could be offered food, the nearest first: `{ id, kind, name, x, z, off, may, why, wants, day, kg, needs, trust, tame }`. `why` not: `'full'`, `'afraid'`, `'asleep'`, `'busy'`, `'meat'`, `'other'` (it eats insects), `'swims'`, `'flies'`, `'water'` (it stands in some), `'far'` (over 26 m from any person). `wants`: how many berries it would eat now. `day`: its food for a day, in berries. `needs`: feedings until it is tame |
| `isle.tame.hold({ id, berries, at, soon })` | food held out to that one, a step before its mouth: beside its body it cannot reach it. `soon()` (may be left out) is where the hand will be while you still walk there, `{ x, z, wx, wz }`, else null: the animal stands, turns that way and waits. `at()`, asked each frame, gives the open palm and the way it points: `{ x, y, z, wx, wz }`. Again with more berries: the next handful |
| `isle.tame.letGo()` | the hand comes back |
| `isle.tame.putDown({ x, z, berries, id })` | berries on the ground, for that one, or for whoever comes. Gives their id; `takeUp(id)` how many were left |
| `isle.tame.trough({ x, z, heading })`, `fill(berries)` | a feeding trough there (one), and berries into it. Set down anew, what was in the last one comes along. `trough(null)` takes it away |
| `isle.tame.foods()` | what lies about: `{ id, kind, x, z, heading, berries, by }` |
| `isle.tame.of(id)`, `list()` | an animal that has been fed, and all of them: `{ id, kind, name, called, model, kg, walk, top, turn, trust, tame, doing, order, need, stuck, wants, food, water, health, fed, feedings, needs, x, z }`. `trust` is 0 to 1; `food`, `water` and `health` are whole numbers, 0 to 100, 100 the best |
| `isle.tame.order(id, what, { x, z, r, who })` | a tame one: `'follow'` (it goes with the person whose place in the `isle.people` list is `who`; without `who`, with whoever is nearest), `'stay'` (where it is now), `'home'` (it lives within `r` metres of x, z and comes to meet you there). `false`: it is not tame |
| `isle.tame.over(id, { x, z })` | one that goes with you is to go over a bridge: it walks there and waits for its turn (the page walks it over with `lead`); `over(id)`: it goes on by itself. Ask `behind(id)` before letting go of one the page walked, or it is drawn back |
| `isle.tame.bar(id, { a, b, r })` | something the page has built that no animal walks through, from a to b; `bar(id)`: gone |
| `isle.tame.on(fn)` | `fn({ what, id, ... })` on the frame it is seen: `'goes home'` (it sets off to where it lives), `'come'`, `'eat'` (its mouth goes to the food), `'ate'` (`berries`, `food`, `left`), `'trust'` (`trust`), `'tame'`, `'full'`, `'startled'`, `'no way'` (nowhere to stand by the food), `'lost'` (one that had ever looked at food of yours died: `cause`; `tame` and `trust`: what it was to you. A tame one does not die, but for being taken away), `'hurt'` and `'well'` (a tame one badly hurt, that limps to you, and mended), `'back'` (found again as a saved run begins under another number: `was`) |
| `isle.tame.wait(on)` | the hand is still held out with nothing in it (a question is being asked): it stands and waits, looking at you |
| `isle.tame.nudge(id, at, secs)` | its nose goes to `at()` for so long: a tame one's own hello |
| `isle.tame.note(id, data)` | what a page keeps with an animal that knows you, plain and small (the game: `name`, `saddle`, `load`), saved with it and found again with it. `note(id)`: that, or `{}` |
| `isle.tame.ride(id, at, after)` | a tame one with a rider. `at()`, each frame, gives where the page has walked it, `{ x, z, h, v }`; its body is posed for that, and `after(body)` is called once it is, in the same frame, so that who sits on it can be set on it. `ride(0)`: down. `isle.tame.ridden` is who |
| `isle.tame.own(id)` | yours at once with nothing fed: for a try page, or an address (`?tame=horned` in the game) |
| `isle.tame.bring(id, x, z)` | one left far behind and out of sight, set down there if it can stand there |
| `isle.tame.way(k)` | how long it takes: `'sitting'`, `'days'`, `'size'` |
| `isle.tame.tell(k)`, `look(id)` | `'light'`: a small ring of light over the one you look at (`look(id)` each frame), filling as it trusts you. `'nothing'`: only what it does |

```js
// one feeding, from the hand
const o = isle.tame.offers(me.x, me.z, 12).find((q) => q.may); if (o) isle.tame.hold({ id: o.id, berries: 6, at: () => palm });
isle.tame.on((e) => { if (e.what === 'ate') bag.berries -= e.berries; if (e.what === 'tame') isle.tame.order(e.id, 'follow'); });
// its three numbers, and who needs something
for (const a of isle.tame.list()) if (a.tame && a.need) say(a.name + ' needs ' + a.need);
```

- **What a feeding does.** A handful is 6 berries. The animal looks, comes with stops on the way (fewer the more it trusts you), stops with its mouth at the food, eats, lifts its head and chews. What it ate is in its reserves in the simulation, as if it had grazed it; a full one does not come. Somebody who runs at it startles it: it goes off a few metres, waits, and trusts you a little less. So does being hurt by a hunter with you beside it. Trust never fades by itself
- **Food on the ground** is only eaten while people keep away from it: 7 m the first time, nearer each time, an arm's length at the end. One animal eats at a heap or a trough at a time
- **The lab's own ground** is closed to every animal, as it always was. A tame one that goes with you waits at its edge, looking your way, and comes on when you come out; food held out from well inside it gives `'no way'`
- **A tame one looks after itself.** Below two fifths of its water, or about a third of its food, it leaves you, drinks or grazes by its own wild thinking, and comes back. While it cannot get there (`need` with `stuck` true: fenced in, or no way) those numbers can fall to 0, and it does not die of that (a stand-in). A hunter can kill it: `'lost'`, and `isle.tame.lost` keeps who and how
- **Big animals and trees.** What goes with you walks where a body of its size can: a grown Triceratops goes round thick trunks and falls behind in dense jungle, and catches up on open ground. A wood fence with one open gate does not let it through (see "Fences")
- **Saved** by `isle.saved()` under `tame`, about 500 letters an animal: who it is, where, its trust, needs and what it was asked. Every island begins with the same animals, so the same one is found again by its number and its genes and set where it was. One that was born since the island began is made again from its genes, age and size: its parents and its scars are lost. The rest of the herd is where a new run puts it. An old save opens as ever, and one without a fed animal says nothing of this
- **Stand-ins**, each in one place: how it is given, told, how long and what first are the page's own to choose (`trytame.js` for the try page); how many feedings each way takes (`TAME.ways`), what one handful is (`mouthful`, `berry`), distances and seconds (`TAME`); how it is drawn (`taming.js` `DRAW`); the ring (`tamemark.js` `MARK`); the trough (`trough.js`)
- **`feedsum.js`**: a draft of the sums, plain data in the shape the game's card shows (`factsOf`, `ask`, `LADDER`); with the math off, `RING` seconds of a held ring

**Meat eaters** (`labs/ecosystem-rt/hunters.js`, its numbers `hunterrules.js` `MEAT`; tests `labs/ecosystem-rt/tests/hunters.test.mjs`). A wild one takes nothing from anybody (`MEAT.wildWon` false); what follows is for one of yours, and for all of them with `wildWon` true. The same calls, with `good: 'meat'` or `'fish'` in `hold`, `putDown` and `fill`, `berries` then counting pieces. `offers` gives them too, with `eats: 'meat'` and `meal`, the pieces it takes at a time; `why` is also `'meat'` (a wild one, not on Friendly), `'drowsy'`, `'sleeps'`.
`isle.drowse(id, n, { from: { x, z } })` puts sleeping darts in and gives `{ need, has, asleep }` (0 only asks; null: no dart is for that one). With the last one in it lies down, out of water first; food laid by its nose (`forId`) wakes it as soon as nobody is within `steps` metres of it; after that meal it has nobody in mind again. `on` tells `'dart'`, `'asleep'`, `'smells'`, `'wakes'` (`meal`), `'meets'` and `'roars'` (yours, at what comes to the wall). `isle.tame.looks(fn)`: `fn(good)` gives `{ geometry, material, size, lies }`, what a piece looks like. `meatsum.js` the sums.

## Nests and eggs

`isle.nests`: the nests on the ground, and the eggs in them; and a baby that hatched with somebody, walked by the page. The simulation's side is `labs/ecosystem-rt/eggs.js`, and like taming nothing of it runs until a page asks: a run with nobody taking eggs is the same run, row for row (`labs/ecosystem-rt/tests/eggs.test.mjs`).

- **Two sorts of nest**, drawn and told of alike. Those the wild lay as the island lives, near people: their eggs hatch there by themselves. And, from `isle.nests.keep(true)` on, one of each kind kept by the island itself, each at its own place for good (`settle`: level, dry, off trunks, stones, ore and buildings, to be walked to straight from the lab): the wild lay few, and in some weeks only. A stand-in. An egg taken out of a kept nest is laid again after `AGAIN` days. A kind with `kept: true` (Carnotaurus, T. rex, Spinosaurus) is told of only there, so that its nest is the far one; the form its egg is of is `as`; no grown one is set to watch a nest of a kind with `meat`
- `near(x, z, r)`, also as `isle.near(x, z, r).nests`: `{ id, kind, name, x, y, z, r, eggs, may, kept, mum, days }`. `may`: one can be taken; `STAY` always lie on. `next(id)` where the egg lies that is taken next, `take(id)` that egg out of it, `egg(kind)` the look of one, `{ geometry, material }`
- `how('friendly' | 'stern')`: a grown one keeps about each nest somebody is near to. Friendly, she stands and watches. Stern, she comes back when somebody is at the nest, calls, and walks at them a few steps, and no more (`MUM` in the simulation's file: every distance and second)
- **A hunter's kept nest has two parents** (`labs/ecosystem-rt/parents.js`, all their numbers `parentrules.js` `PARENT`): grown animals of the simulation, more than the run's own number of that kind, set down once out of everybody's sight and never saved (an opened game has them there again). The simulation is told of these nests once, `eggs.guard`, wherever anybody is.
  Each keeps about the nest, goes off to drink or hunt in its turn, and comes back; `two(id)` says `{ id, at: 'home' | 'off' | 'back', why, sure, asleep }` of each. How sure one is of somebody grows by sight (light, bushes, how it faces), smell close by and hearing (`sense()`); it looks, calls, walks at him, springs. `thief(id)` while an egg of that nest is in somebody's arms, `thief(null)` when not.
  `isle.minds.on` tells `watch`, `warn`, `comes`, `crouch`, `lunge`, `strike`, `gives up`, each with `nest`. Meat that smells (`isle.smell`) up to 150 m off draws them. Pages that never `keep(true)` have none of it.
- `hatch({ token, kind, form, sex, x, z, heading, who, grow })`: an egg somebody kept warm has hatched. `isle.tame.on` tells `{ what: 'hatched', id, token }`; it is tame from its first breath (`isle.tame.list()`, `egg`: the token). `feed(id, n)` berries from a low hand; `meal` in its card: how many it would eat now
- `isle.tame.lead(id, at)`: a baby at somebody's heels. `at()`, asked each frame, gives `{ x, z, h, v, y, mood, play, off, look, laid }` (`laid(body, a)`: bones laid over the pose, as a hatchling's curl), and its body is posed for that. As many as there are. `lead(id)`: its own again. `isle.tame.small(id, k)`: drawn k times its size, for its first day
- `eggkinds.js` is the table: how long and wide an egg of each kind is, its form, colour and spots, how many lie in a nest, bare or under heaped leaves, how long they take and how warm they like it, each with what it was taken from. `nestwork.js` draws them; `nests.js` has the rules and runs without a page (`tests/nests.test.mjs`)
## Animals that mind you

What the wild does about people, by how frightening it is asked to be. The rules, and every number of them, are the simulation's (`labs/ecosystem-rt/people.js`, its one table
`mindrules.js` `MIND`; the ground round the lab, finely, `labground.js`); `minding.js` tells it and draws what comes back, `eyes.js` the eyes that catch the light. **With no setting told a run is the same run, number for number**
(`tests/people.test.mjs`), and so it is with one told while nobody is out of doors and nothing is shut in.

Somebody who comes right up to a hunter (within 7 metres; not a T. rex, which turns and springs by its own rules) is turned to, threatened and called at, whatever it was doing; then it springs or runs off, by odds (`MIND.face` in `labs/ecosystem-rt/mindrules.js`): bolder with its pack near, less when run at or when there are two of you. Never on Friendly.

- `'friendly'`: nobody is ever hunted, charged or shoved. A big hunter you walk up to turns away. Nothing that is called comes.
- `'adventure'`: raptors and middle-sized hunters may stalk somebody by night; by day they watch and give way. A mother with a small one looks, stamps and calls first, and only then shoves.
- `'scary'`: the same by day too, for the hungry ones, now and then; the tyrants as well.

**Shut in**: one that is inside a closed ring round the lab (within 45 m of it), plant eater or hunter, none that is tame: `mind` `'shut in'`, `ph` `'shut'`, then `'out'` on its way through the gate; `'shut in'`, `'way out'`, `'let out'` are said by `on`. It never starves or goes thirsty for it: a plant eater gets hungry down to `MIND.shut.food` of its reserves, so that it can still be won over, and no further. One of a siege that is walled in on its way home is told the same (`ph` `'shut'`, `siege` false), and goes home once there is a way out.

A stalk is read before it is a hit: it stops and looks, comes round behind with its head low and still, stops, calls, crouches, and only then springs. The spring ends with its jaws at them and its chest before them; no step of a hunter ends in anybody or goes through them (`MIND.body`), and it goes off on the side it came from. Nothing ever comes onto the lab's own ground.

| | |
| --- | --- |
| `isle.minds.setting('adventure')` | from then on; `setting()` what it is |
| `isle.minds.base({ x, z, r, cut, solid })` | the lab: nothing comes within `r`; `cut` the heading its open side looks, where a big one puts its head in |
| `isle.people([{ x, z, y }, ...], [heading, ...])` | who there is, each frame, and which way each looks (they come from behind) |
| `isle.minds.call({ kind, n, bold, not, id })` | a pack (`'raptor'`), or a big one (`'tyrant'`), is drawn to the lab out of the nearest there are: real ones, set down out of sight if they live far off. `bold: false`: they stand off and call. `dismiss()`: home, no hungrier than they came |
| `isle.minds.add({ x, z, r, kind, force })` -> id | something hunters mind (a light, a fire, a wire): they stop at its edge and go round. `move(id, { ... })`, `remove(id)` |
| `isle.smell({ x, z, s, r, piece, at, id })` -> id | FOOD THAT SMELLS at x, z: `s` kilograms of it (a carcass's own rule for how far off that is smelt, how good it is, how dangerous the way), `r` how near its middle one can come, eaten in pieces of `piece` kg. Told again with its id: as it is now. `isle.smell(null, id)`: gone. `at(x, z) -> { x, y, z }`: where one that stands there puts its mouth (left out: the ground). Hungry meat eaters come and eat; a pack called to the lab goes to it before all else if there is a way to it, tries the wall nearest to it if there is none, and goes home fed. `isle.smells()`: all there are |
| `isle.hunters(x, z, r)` | who is near with somebody or the lab in mind: `{ id, kind, name, called, x, z, off, mind, ph, who, siege, health }`, `mind` `'watching'`, `'stalking'`, `'testing'`, `'leaving'` |
| `isle.hit(id, { harm, from, push })`, `isle.scareOff(id, from, why, secs)` | it is struck, or takes fright. `lifeOf(kg)`: how much harm an animal takes |
| `isle.minds.on(fn)` | `fn({ what, id, ... })` on the frame it is seen: `'stalk'`, `'crouch'`, `'strike'` (`who`, `harm`, `push`: told of a quarter of a second before it is there), `'bites'` (its jaws have come down: a blow lands then), `'edge'`, `'claw'`, `'leap'`, `'leant'` (`piece`, `times`), `'way in'`, `'goes'`; at food that smells `'smells'` (it is on its way), `'feeds'` (its mouth goes down), `'eats'` (`smell`: the id, `left`: how many pieces are left); of a heavy one `'step'` as each foot comes down; all of them are at the top of `minding.js` |
| `isle.minds.mouth(id)`, `down(on)`, `taken(x, z)` | where its mouth is drawn; whoever they are after has fallen, and they lose interest; what lay dead there is gone (somebody took it) |

By night their eyes catch the light and the moon lies along their backs (`eyes.js`): the first of them that is seen among dark leaves. `isle.weather.shiver(k)` makes standing water tremble, for a heavy foot.

Whether a blow lands is the page's to say (where the mouth is drawn, what stands between), and so is whether a wall gives: `isle.fence.takeDown`.

## The weather

`isle.weather` (`weather.js`): clear till somebody asks for something else, and in clear weather every picture is the same as without it.
- `want(kind, secs)` goes there slowly, kind `'clear'`, `'cloudy'`, `'rain'` or `'storm'`; `put(s, q)` lays on that much at once (`s` 0 clear to 1 a full storm, `q` how much thunder is in it), for a page that plans its own weather
- `now` ({ cover, dark, grey, thick, rain, blow, thunder ... }), `kind`, `wet` (0 to 1: rises in about a minute of hard rain, dries over some minutes), `gust`, `flash`, `night`, `open` (how much of the daylight still comes through)
- `onBolt(fn)`: `{ x, z, km, secs, near }` when lightning strikes; the thunder is the page's to play, `secs` later. `strike(near, km, way)` makes one. Never more than three flashes in a second
- `roof(name, { x, z, r, topAt(x, z) } | null)`: no rain falls under it, and it splashes on top. `lamp(name, { x, y, z, reach, colour } | null)`: rain is seen falling in its light
- The rain's own drawing (`rainwork.js`) is fetched and made ready with the first cloud, long before a drop falls. `wet.js` `wetThing(material, soaks)` lets a Lambert or Standard material get wet
- The dial `rain`: a little, more, all of it. Every number is in `weatherrules.js`, most of them stand-ins. To try it: the Clock window, "The weather", or `?weather=storm`

## The night

The sun sets about 18:00 and rises about 6:00. At midnight the moon lights the island in a dim blue: the sky is dark blue with stars, and trunks, bushes and the way between them are plain to see for some tens of metres. A lamp would show, and nobody needs one to walk.

## The try page

`try.html`: the island in a bare scene with a clearing at `LANDING[0]`, seen at eye height. Arrow keys or WASD walk, Shift runs, dragging looks about, V goes behind a plain figure. He stops at trunks, animals, deep water and steep ground. A turning box stands on the screen while the island loads. `?q=potato|normal|gaming`, `?hour=8`, `?place=0`, `1`, `2` ... another of the landing places, standing before the lab's door with the herd in sight as a game has it, `?ring=1` the clearing's edge drawn, `?clearing=0` none, `?behind=1`, `?quick=1` loads all at once.

What stands in front of him is named on the screen: **E**, or a tap on the picture, fells the tree, splits the boulder, picks the bush or tastes the water, and then takes away what lies there. **T**, or its button, makes the island's days go by 60 and 600 times as fast, to see things come back. **K** keeps the island in the browser and loads it again as it was; `?fresh=1` forgets it.

The small menu at the top right has **Walk**, **Orbit** and **Fly** (the camera) and five windows. **Fence**: set corners by clicking the ground, or take a ring round the clearing; choose which pieces are gates and what it is made of; clear the way; build it one piece, one after another or all at once; take it down; open and shut its gates (**G** does the nearest one). The line is green where a piece can stand and red where not. **Go to**: the nearest herd, the fence, the clearing. **View**: the quality, how fast the days go by, and the fence's two dials. **Loose things**: in or out of sight, the glint, how thick each kind lies on each ground (live), what is within reach; walk up to one and press **E** to take it. **Taming**: berries out of nowhere, a place before the nearest plant eater, and what it thinks of you; the three ways to give, to be told, how long it takes and what a tame one does first. The game's person is loaded when it is opened (`?tame=1`: at once), and **E** does what the sign at the animal says.

## The files

`island.js` the piece; `clearing.js` the clearing and the landing places, `landing.js` how those were found (no page loads it); `lamps.js` light at night that falls on everything, written into three.js's own lines as the haze is (`prepare` calls it after `installAir`), its shadows of walls and trunks one small picture; `firstsight.js` where a herd can be seen from a door; `notice.js` which plant eater looks up at a person, and when; `dials.js`; `steps.js` long work a piece at a time; `walk.js`; `runworker.js` the simulation's worker when an hour is asked for; `terrain.js`, `land.js`, `groundTex.js` the ground; `water.js`, `waterland.js`, `sea.js` the water; `plants.js`, `jungle.js`, `kinds.js` the plants; `fence.js` a fence's pieces, where they can stand and what is saved (plain sums), `fencing.js` `isle.fence`, `fencework.js` what a fence looks like; `tryfence.js` the try page's windows; `loose.js` where stones, sticks and vines lie (plain rules), `looseshape.js` their shapes, `loosework.js` how they are drawn, `lying.js` the three tied to the island, `tryloose.js` their window; `gather.js` what can be gathered and how it comes back (the rules), `felled.js`, `fall.js`, `cut.js`, `notch.js`, `growworker.js`, `bits.js` the felled tree, its stump and the young one, `berries.js` the berries growing back, `taming.js` `isle.tame`, `mouthto.js` a mouth brought to a place, `tamework.js` the berries held out or put down, `trough.js`, `tamemark.js` the ring of light, `feedsum.js` the sums, `trytame.js` and `trybody.js` the try page's person and its Taming window; `boulders.js`, `rock.js` the boulders; `sight.js` which trees stand between the camera and him; `bodies.js`, `driver.js`, `lod.js`, `models.js` the animals; `daylight.js`, `cloudSky.js`, `air.js` the light; `sound.js`, `breath.js` the sounds. Tests: `node --test labs/dino/tests/*.test.mjs`.
