# The Wormhole Lab

A research lab from Pi Nebula's station kit, before the experiment and after it, when only what was inside a perfect ball is
left. Open `labs/wormhole/` from any plain web server. What each file is for is in its first lines; the ones that matter here:

| | |
|---|---|
| `plan.js` | the rooms' rectangles, the doors, the windows, the lobby's glass fronts, the ball, the walk |
| `building.js` | the shell only: walls, floors, ceilings, doors, roof, under the floor |
| `rooms/<id>.js` | **one file a room**: `machine control closet store pump fab cap conf lobby hall` |
| `place.js` | how a thing is put somewhere: `P`, `on`, the walls `N W S E` |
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

**Where the maker's models are solid**, `models/solid.bake` (207 KB). `node labs/wormhole/tools/remake.mjs solid`, a minute and a
half on six cores. It reads the files the models came in, which are not in this repo (`~/pw/space-math/tripo/`, or `MODELS=`), and
asks of a grid of points how far the model's surfaces wrap round each. Only needed when a model is added or changed (`JOBS` in
`tools/solid.mjs`); `remake.mjs` leaves the file alone on a machine without those files.

The remaker needs Playwright and `_gpu.cjs` from `~/pw` (or `PW=`), and takes its turn through `~/pw/.chrome.lock`.
