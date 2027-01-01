# The Wormhole Lab

A research lab from Pi Nebula's station kit, before the experiment and after it, when only what was inside a perfect ball is
left. Open `labs/wormhole/` from any plain web server. What each file is for is in its first lines; the ones that matter here:

| | |
|---|---|
| `plan.js` | the rooms' rectangles, the doors, the windows, the lobby's glass fronts, the ball, the walk |
| `building.js` | the shell only: walls, floors, ceilings, doors, roof, under the floor |
| `rooms/<id>.js` | **one file a room**: `machine control closet store pump fab cap conf lobby hall` |
| `place.js` | how a thing is put somewhere: `P`, `on`, the walls `N W S E` |
| `lotplan.js`, `lot.js` | the car park before the front doors, seen through the lobby's glass until the experiment: its layout in numbers (bays, which cars, where the bushes stand, the ground's shader), and what draws it |
| `parts.js`, `small.js`, `models.js` + `things.js` | parts more than one room uses: benches, shelves, small things, the maker's own models, and every size |
| `stands.js` | the rules for what stands in a wall, a post or another thing, and what is over a ceiling lamp |
| `ceilings.js` | the ceiling lamps: where each is set in its square, clear of slants, ribs, beams and pipes |
| `light/<id>.bake` | the saved light, one file a room, and `outside` |

## Furnishing a room

**Stay in your room's file**, `rooms/<id>.js`. Then any number of rooms can be worked on at once and merged in any order.

1. `furnish(kit, room)` returns the list of things. `P('cabinet', x, z, W, 'double')` puts a cabinet at x, z in the plan's metres
   with its back to the west wall (N up the page, W left, S down, E right); a wall's face is 0.22 m in from the room's edge and
   its ribs 0.4 m. `on(BENCH, 'labThing', x, z, N, 'mug 40')` stands a mug on a bench, turned 40 degrees. `room` is the room's
   rectangle in the plan, `{ x: [from, to], z: [from, to], h, name }`; the hallway's is `{ outer, inner }`.
2. **A part of your own** goes in the same file under `parts`: `{ name, variants, sizes, build(p, variant, tools) }`, drawn with
   the kit's `p.slab`, `p.cyl`, `p.sweep`, `p.lathe`; `tools` hands you what you would import (`TOOLS` in `parts.js`: THREE,
   circle, line, COPPER...), because a room's file imports nothing. `sizes: { variant: [x from, to, z from, to, y from, to] }` is
   printed for you by `tools/remake.mjs sizes`. If things stand on it, `top: 0.62`. If it hangs on a wall, `hung:` and how far it
   reaches to each side in metres (`true` if it may cover a wall's posts). If it is loose cable and the like, `loose: true`.
3. **A view button**: `export const views = { pumps: { label: 'Pumps', tip: 'What it shows.', from: (after) => [[eye x, y, z],
   [looked at x, y, z], degrees] } }`. It appears in the row by itself, and as `?view=pumps`. `after` is true after the experiment.
4. **Walls and floor** (not the hallway's): `export const shell = { bare: { 0: [[-2, 2]] }, mix: ['plain', 'dark'], floor: (x, z) =>
   'tread' }`: a stretch of a wall without ribs (0 N, 1 W, 2 S, 3 E), other panels, another floor plate. `lamps: (x, z) => z > 8` says which
   2 m squares of the ceiling have a lamp (left out: every other one); hang nothing across one (`tests/lamps.test.mjs`).
5. **The cut needs nothing from you.** It is in the shader: every box is a hollow shell, every round thing solid. Only a new kind
   of *material* (not a new colour) needs work, in `cut.js`. `solid(geometry)` marks a box solid right through, as concrete.
6. **The power goes out after the experiment.** Anything that glows must be made with the kit's own glow or screen (`p.glowSlab`,
   `p.add('glow', ...)`, `p.screen`), and what it throws on the room with `p.light(at, strength, colour, facing, reach)`. Those go
   dark by themselves. Never a bright paint or a lamp of your own: it would still shine in the dark.
   The one exception is `emergency.js`: the few red battery lamps and EXIT signs, placed there for the whole building. They glow
   only when the power is out, and only where the ball left them whole.
7. **Triangles**: a room's own things may have 30,000 (the machine room 60,000, the fabricator lab 50,000, the capacitor room
   45,000: `BUDGET` in `things.js`). `tools/remake.mjs check` prints what each has. A table is 340, a cabinet 460, a crate 620, a bench 710
   (`tools/remake.mjs sizes`).
8. **Before you hand it over**: `node labs/wormhole/tools/remake.mjs <id>` (your room's light), then
   `node --test labs/wormhole/tests/*.test.mjs`. A fault names the room. What your room should always have goes in a
   `tests/<id>.test.mjs` of your own. Leave the version numbers (`?v=`) alone.

If you need a new small thing, sign or model that other rooms will use too (`small.js`, `words.js`, `models.js`), say so to
whoever merges: two rooms adding to those at once is the one way left to collide.

## The lab as one piece

`lab.js` is the whole lab, the building, its cut, light, power, doors and where it can be walked, for any page's three.js scene and
camera. This lab's own page (`main.js`) uses it, and so does `try.html`, the example of a game: the piece at x 500, z -300, turned
30 degrees, on uneven ground, walked from the conference room to outside. One lab a page.

```js
const lab = await makeLab({ renderer, scene, tier: 'normal', sun, at: { x: 500, y: 14, z: -300, heading: Math.PI / 6 },
  ground: (x, z) => height, around: (after) => { island.visible = after; } });
```

`tier` potato, normal or gaming; `sun` the page's one DirectionalLight (with it the lab makes no light of its own); `at` where it
stands (metres; `y` the floor's height; `heading` any turn about straight up); `ground` the height of the page's land AS DRAWN;
`around(after)` is told when the page's own world must be round the lab (`true`) or the lab's yard and sky (`false`).
`turn` (left out: all at once) a call that gives a promise, the next frame say: the lab is then built some 12 ms at a time with a turn between, for a page
that shows or answers something meanwhile. `lab.warmSoon(draw, turn)` is `lab.warm` in the same way.
It takes about 3.5 s to load, 1.8 s of it working out where one can walk, whole and cut (worked out each load: nothing to remake).

**Each frame:** walk, then `lab.update(dt, { eye, people })`, place the sun, `camera.updateMatrixWorld()`, `lab.look(camera)`, render.

- `lab.update(dt, { eye, people })` screens, the yard's sky, the doors for `people` (everybody's feet), the experiment. Gives how
  white the picture is, 0 to 1, for the page to lay over it.
- `lab.look(camera)` shows only the rooms that camera can see. Gives `{ rooms, out }`; `out` false: nothing of the outside shows, so
  the page may leave its island undrawn.
- `makeLab({ mirrors })`: what the shiny things mirror, kept from another visit by the page (`mathozoic-island/src/keeping.js`). `makeLab({ over })` hands the lab back before one can walk in it: wait for `lab.walked`, then `lab.join(walls)`.
- `lab.warm(draw)` once, behind the loading notice: every room and both worlds drawn, so nothing is made ready in the walk.

**Before, after, the experiment**

- `lab.experiment.start()` begins it (a flash rises, `around(true)` and the change on a wholly white frame, it fades). `.stage` is
  `before`, `flash`, `swap`, `fading`, `after`; `.white`, `.since`. A slow frame never shows the change.
- **The charge before it** (`charge.js`): `lab.charge(t)` each frame, t the seconds still to the flash: from 5 down the light climbs the
  coils to the gap, lamps come on up the posts, it lights the machine room and comes in at the control room's window, the rooms' own lamps
  sink, the countdown clock and the screens count each second; for t a little over 5 (`CHARGE.spin`) the clock runs down to there. `null`:
  held, as ever; broken off, it sinks away by itself. The page starts the experiment at nought. `chargeOn` in `CHARGE_GLSL` is its light, for
  a page's own people (`chargeUniforms`). `lab.keepShut('control', on)` keeps that door shut meanwhile, whoever comes near.
  The last three numbers show as they are said in the game's countdown line (`COUNT`), not at even seconds.
- **The projector** (`projector.js`; the box is `confProjector` in `rooms/conf.js`) hangs over the conference table and throws the countdown on the big screen,
  its light seen in the air. `lab.slide(texture, secs)` throws a page's own picture instead (any three.js texture twice as wide as it is high; `null`: the countdown again),
  one melting into the next; `lab.dim(k)` turns the rooms' lamps down for it, 1 as ever, 0 as low as they go (`LOW` in `oneroom.js`: any lower and the power would be taken to be out). No power, no picture.
- `lab.setAfter(true)` with `lab.experiment.reset(true)`: straight to after it (a saved game). `(false)` for both: before it.
- The lab is at its place from the start and its own yard is round it, so nobody is moved at the change.

**The page's light**

- `lab.exposure(e)` whenever `renderer.toneMappingExposure` changes. Rooms, cut faces and red lamps then look the same at any
  exposure; the outside of the building takes the page's light as the land does. Before the experiment use `EXPOSURE` (0.74).
- `lab.day({ sun, colour, level })` the island's hour: the way to the sun (unit vector), the colour of the day's light, how bright it
  is 0 to 1 (left out: by the sun's height). Rooms are dark at night but for the red lamps and EXIT signs. Always the sun here, also
  when the light handed over is being the moon.
- `lab.dress(hemi)` before the experiment, each time the sun is placed: makes the page's sun, and its sky light if given, the yard's.
- The sun's shadow map is the page's: drawn every frame, its box following the eye, any size. What of the lab stops the sun are plain
  shapes that only that map sees. With no shadow map (`castShadow` or `shadowMap.enabled` off) no sun is let indoors.
- The haze: `installAir(THREE)` (`../dino/air.js`) before `makeLab`, and set `scene.fog` before the first picture. The rooms keep
  the tone curve without the island's lift of dark tones; the torn earth takes it, as the land does.
- Near and far: near 0.1 with far 40,000 is right for a person's eyes and for a camera behind them kept off walls as
  `pi-nebula/src/chase.js` keeps it. 0.05 looks the same indoors and costs far land its sharp order.

**The land:** at the ball's edge (12.5 m from the middle: `radiusAt(PLAN.sphere, 0)`) within 0.3 m of the floor's height, below the
floor inside it. The lab lays the lip of soil, the pressed grass (3 m out) and, where the land is lower, the ball's own earth on it.
`lab.openGround(material)` drops the page's ground wherever it still comes up inside the ball. Changed land: `lab.stand(lab.where)`.

**Walking**

- `const walls = makeWalls({ zones: [], doors: [] }, { ground: lab.groundAt }); lab.join(walls);` with `pi-nebula/src/walls.js`, then
  `player.js` and `chase.js` as they are. The part is named `lab` and changes itself at the experiment. Floors, walls and furniture end
  at the ball. `walls.reach` keeps a camera out of the walls, from outside too.
- Doors open by themselves for `people` while the power is on. After it nothing does: `lab.openDoor('control')`,
  `lab.openDoor('control', false)`. Whole after the cut: `control`, `machine`, `closet`, `conf`. Gives false for a door that is gone.
- `lab.indoors(p)` is that point in what is left of a room. People take the page's lights, and stay grey in a room that is deep red; to give
  them the room's own (the red lamps, the day at the door, the charging machine) call `lab.lit(material, { share, dark, gone })` once for each
  of their materials before the first picture, and turn those three as they walk (`onpeople.js`; the game's `src/light.js` does).

**Places:** `lab.places()` in the world, where the lab stands now: `seats` (eight: `at` on the seat, `heading`, `side`), `way` (the walk
from the conference room to the window, corner by corner), `window` (`at`, `heading`, `look`, `beside`: two spots for others), `door`
(`id`, `at`, `inside`, `heading`), `out` (`edge`, `path`). A heading is `player.js`'s: 0 looks along +z, a quarter turn along +x. The same in
the plan's metres, with no three.js: `places.js`. `lab.at([x, y, z])` plan to world, `lab.toPlan(p)` back, `lab.heading(h)`.

**The dials** (`dials.js`, the shape of `../holo-ui/dials.js`: `DIALS[name].set(step)`, `on(name, fn)`, `setTier`; `ORDER`, first to give up
first): `labRoof`, `labInsides`, `labEdge`, `labMirror` (takes the rooms' pictures again: turn it at a hidden moment), `labYard` (this
lab's own page only), `labCharge` (what the charging machine lights), `labProjector` (the projector's light in the air: plain, with shafts, with dust in it), `labLamps`, `labShade`. At step 0 of all of them the lab stands, is lit, goes dark and is walked the same.

What is where: `stand.js` where it stands and the page's exposure; `clip.js`, `walk.js` the shapes the ball left; `footing.js` its edge on
the land; `experiment.js`; `places.js`; `dials.js`. The rules are held by `tests/piece.test.mjs`.

## One room first

A page that must show something at once can show the conference room without the lab: `light/conf.room` is what is seen of it from one seat (`SEAT`),
built and lit by this lab's own page and packed small (161 KB), and `oneroom.js` draws it in the lab's own materials: in Mathozoic Island it is on the screen 0.75 s after the page is
asked for. **After any change to the conference room**: `node labs/wormhole/tools/remake.mjs conf`, or the first picture is the old room's.

```js
const R = makeOneRoom({ saved: await openRoom() }); scene.add(R.group);   // it stands in the plan's metres: give the group the lab's place and turn
R.within(renderer, () => renderer.render(scene, camera));                 // what the lab's materials share is set for it, and put back
```

Look from that seat only: what can't be seen from there is not in it. A view that will leave the seat asks for the same room whole, once the first
picture is up: `R.whole(await openRoom(WHOLE))` (`light/conf-whole.room`, written by the same command). When `makeLab` is done, draw that instead, from the same place, and
`R.dispose()`. `packroom.js` says what is kept and how finely, `roomfile.js` reads it (no three.js). It is made with the room's light
(`remake.mjs conf`, or `remake.mjs room` alone), and `tests/oneroom.test.mjs` says when it is older than the room. The game's start: `mathozoic-island/src/start.js`.

## After merging

    node labs/wormhole/tools/remake.mjs            # where the models are solid, every room's light, then the check
    node labs/wormhole/tools/tags.mjs origin/main  # the version numbers, against what is live now
    node --test labs/wormhole/tests/*.test.mjs

If two branches both changed the same `light/*.bake`, take either: it is worked out again here.

## What is worked out beforehand

**The light**, `light/<id>.bake` (about 900 KB in all). `node labs/wormhole/tools/remake.mjs light`, or room names for only those.
About a quarter of a minute for all rooms on the desktop, plus any wait for its turn at Chrome. It opens the page itself, headless,
with `?bake=live`: the page builds the lab, works out for every corner of every shape how closed in it is and what each lamp throws
on it (40 looks round, in cubes of 7 cm), with the maker's models casting shade too, and hands back the numbers. It reads
everything that has a shape or a lamp: `plan.js`, `building.js`, `rooms/`, the parts, the models and the kit in `pi-nebula/kit/`.
Every room is worked out against the whole building, so a room made alone comes out the same, to the last number, as when all are
made together; only its neighbours' last few corners by the door, and under its floor, wait for the full run. Each file keeps the
shape it was made for. If a room has changed since, the page works that room out as it loads, slower and coarser, and says so in
the console.

**One room ready to be shown**, `light/conf.room`, and whole, `light/conf-whole.room`: written with the conference room's light, or alone by `remake.mjs room` ("One room first", above).

**Where the maker's models are solid**, `models/solid.bake` (207 KB). `node labs/wormhole/tools/remake.mjs solid`, a minute and a
half on six cores. It reads the files the models came in, which are not in this repo (`~/pw/space-math/tripo/`, or `MODELS=`), and
asks of a grid of points how far the model's surfaces wrap round each. Only needed when a model is added or changed (`JOBS` in
`tools/solid.mjs`); `remake.mjs` leaves the file alone on a machine without those files.

The remaker needs Playwright and `_gpu.cjs` from `~/pw` (or `PW=`), and takes its turn through `~/pw/.chrome.lock`.
