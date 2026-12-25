# Hologram UI Lab

The screens of a planned dinosaur island game, tried for real in one small clearing: a crate, a few trees to fell, a fire
pit, a partner, a stump and some logs. The clearing is only a stage; the screens are the work. Every one is light: a sheet
that rises from an emitter, thin blue lines, a border that steps in and out at 45 degrees, letters drawn as an instrument
draws them.

Open `labs/holo-ui/`. Orbit is the first view; **Walk** (top left) is the game's own.

| Key | Does | Touch |
| --- | --- | --- |
| W A S D, Shift | walk, run | the stick |
| drag | look round | drag |
| E | use what is before you (hold it to chop with math off) | tap or hold the sign |
| I or Tab | what you carry | Carrying |
| 1 to 5 | take a tool in hand; again puts it away | the tool row |
| M, P | the map, planning from above | the tabs on what you carry |
| V | behind you, or your own eyes | Game window |
| 1 to 4, H | answer, Help | tap |

`?view=walk|crate|tree|fire|plan  ?math=0  ?you=woman  ?q=potato|normal|gaming` set how it opens
(`?you=woman`: the woman is the player, the man her partner). `?studio`
hides the lab's own windows and `?board` shows the ten things alone (both for pictures).

## What is where

- `frame.js` the one border every panel uses (`drawFrame`: cuts and steps, all level, upright or 45 degrees), slots, buttons, tabs
- `type.js` the letters; `holo.js` a panel of light (`Panel`), the light from its emitter (`makeCone`), scan lines, flicker
- `items.js` the ten things in code, wire and textured (under the pointer each spins as a wave of texture crosses it); `board.js` all ten side by side
- `inventory.js` the crate and what you carry; `chop.js` the prompt, the card, the ring, the fall; `beam.js` the storage bar and beam
- `marks.js` the partner's marker and the hunger sign; `map.js` both maps; `plan.js` the fence and the blue grid
- `logic.js` the sums, with no drawing in them (tested); `dials.js` every costly effect
- `swing.js` the axe's swing as sums (tested): where the axe, the hands along it and the body are at every moment, when each
  blow lands; `grip.js` lays a person on it: a tool in a closed hand, both hands on the axe, the feet planted
- `walk.js`, `people.js`, `stage.js` the clearing. Trees and ferns are the Flora Library's, the two people the space crew's,
  the windows and orbit the Wormhole Lab's.

`node --test labs/holo-ui/tests/*.test.mjs`. After changing files: `node labs/holo-ui/tools/tags.mjs <the commit now live>` sets
the `?v=` numbers.

## A person and a tool

`new Grip(person, { ground, tools })` on one of the crew kit's people (either skeleton), made after `addMoves`. `hold(id, make)`
puts a tool in the right hand (or takes it away) over a moment; the fingers close round its handle by its own thickness, and
the arm still swings with the walk. `chop(tree, n, seed)` fells a tree in n blows: the axe follows `swing.js`, the hands follow
the axe, and `before(dt)` says how many blows have just landed, so the chips and the ring's tick come with the edge. `stop()`
lets a blow already coming down land, or eases a draw-back away. A new tool is a row in `TOOLS` (swing.js): its size, its
handle's middle line and thickness, its edge, and where the hands go. The question counts 3 chops for every
inch of trunk (`CHOPS_AN_INCH`, logic.js); one swing seen does 3 of them (`CHOPS_A_SWING`, a stand-in pairing). `besideOf`
(swing.js) picks the side of the trunk to stand on, so that the view the job starts in sees the edge meet the wood.

## The dials, and how a governor would turn them

Each costly effect hangs on one dial in `dials.js`: `{ name, steps, set(step) }`, lowest step first. The system that owns
the effect listens with `on(name, fn)`; nothing else knows about it. At step 0 of every dial all of it still works and
reads. The tiers are only a step for each dial (`setTier('potato' | 'normal' | 'gaming')`).

The governor (`shared/governor.js`; how a game gets one of its own: `shared/GOVERNOR.md`) already works this way round, and
its `dialsFrom` takes the table here as it stands, which does steps 1 to 3 below. Mathwood's tables
(`mathwood-valley/world/governor.js`) are the big example. A game's governor has a table,
`DIALS`, each dial with its `lane`, whether it turns `live`, and its `levels` (lowest first), and it calls whoever asked with
`G.on(dial, fn)`, `fn(value, level, name)`. It climbs a ladder of single steps while the frame rate has room and comes back
down it when it has not. It has two lanes: `people` turns while playing, but only out of sight; `scenery` turns at a moment
that hides the change (a menu open, the title). To drive this page's dials:

1. Give its table a row for each dial here: `lane: 'scenery'`, `live: 'live'`, its `levels` made from `steps` and `values`.
2. Put their steps on its scenery ladder, dearest for the least loss lowest down. `ORDER` in `dials.js` is that list from the
   other end, the first to give up first: the stage (`plants`, `shadows`), then the show (`beam`, `rays`, `turning` ...),
   and `writing` and `sharpness` last, so the words stay clear.
3. Pass its answer on: `for (const name of ORDER) G.on(name, (value, level) => DIALS[name].set(level))`.
4. Its hidden moments need one more kind: a hologram that is folded away. `beam`, `rays`, `grid`, `relief`, `scan` and
   `flicker` cannot be seen to change while their screen is down, which on a walk is nearly always.

All of these turn while the page runs. (`plants` thins what already stands; which plants stand is chosen as the page loads,
by the tier.) The governor itself is not changed here, and this page does not run it: the Dials window turns them by hand.
