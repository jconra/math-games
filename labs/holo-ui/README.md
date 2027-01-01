# Hologram UI Lab

The screens of a planned dinosaur island game, tried for real in one small clearing: a crate, a few trees to fell, a fire
pit, a partner, a stump and some logs. The clearing is only a stage; the screens are the work. Every one is light: a sheet
that rises from an emitter, thin blue lines, a border that steps in and out at 45 degrees, letters drawn as an instrument
draws them.

Open `labs/holo-ui/`. Orbit is the first view; **Walk** (top left) is the game's own. The **Questions** window goes to a tree, a
stand-in boulder or a stand-in bush and asks any step of its ladder, or lets a pretend child answer and shows where their level goes.

| Key | Does | Touch |
| --- | --- | --- |
| W A S D, Shift | walk, run | the stick |
| drag | look round | drag |
| E | use what is before you (hold it with math off) | tap or hold the sign |
| I or Tab | what you carry | Carrying |
| 1 to 5 | take a tool in hand; again puts it away | the tool row |
| M, P | the map, planning from above | the tabs on what you carry |
| V | behind you, or your own eyes | Game window |
| 1 to 4, H | answer, Help | tap |
| C | make a thing (the Making window switches this on) | Make, or the Make tab |

`?view=walk|crate|tree|fire|plan  ?math=0  ?you=woman  ?q=potato|normal|gaming` set how it opens
(`?you=woman`: the woman is the player, the man her partner). `?studio`
hides the lab's own windows and `?board` shows the ten things alone (both for pictures).
`?make=A|B|C  ?set=A|B|C  ?show=A|B|C  ?take=A|B  ?step=1..14  ?parts` open it with making on (below); `?board=make` shows the first tools
and their parts alone.

## What is where

- `frame.js` the one border every panel uses (`drawFrame`: cuts and steps, all level, upright or 45 degrees), slots, buttons, tabs
- `unit.js` how large a point is: everything of light is measured in points, one pixel each in a window of 1280 by 720 and smaller, more in a larger one
  (`sized(innerWidth, innerHeight)` when the window's size is read, `spotOf(event, canvas)` for every pointer: never the page's own pixels)
- `type.js` the letters; `holo.js` a panel of light (`Panel`), the light from its emitter (`makeCone`), scan lines, flicker. **A page that is open says where it stands: `PAGES.set(who, () => box)`** (its middle and half its size
  in points from the screen's middle, or `true` for the whole screen, or nothing when it is shut), and names over heads and arrows behind it are not drawn (`covered`)
- `items.js` the ten things in code, wire and textured (under the pointer each spins as a wave of texture crosses it); `board.js` all ten side by side
- `inventory.js` the crate and what you carry; `chop.js` the prompt, chopping, the fall; `beam.js` the storage bar and beam (whole logs and
  stones of light; berries as round beads, one each)
- `figure.js` a person drawn as lines, and a tool's mesh; `hungry.js` the hunger sign: both without anything of this page, so a game can ask for them
- `ask.js` the question on its card at any thing, its Help, and the ring for math off; `askpics.js` its pictures (a sum gives the true numbers; `onCard` decides what the question's own card shows of them: nothing that is not in its words, never the answer; what is too much to count is a bar in parts. The game's `tests/askpics.test.mjs` holds every question to it); `questions.js`
  the lab's own Questions window. What is asked, the answers and the Help's steps: `mathwood-valley/src/math/gathering.js`
- `helpparts.js` the parts Help is gone through in with its arrows (a hard multiplication is always worked on paper in a part of its own), and how each sum is done in the head (`headWay`)
- `marks.js` the partner's marker, and where the hunger sign hangs here; `map.js` both maps (its sums: `maplogic.js`); `plan.js` the fence and the blue grid
- `logic.js` the sums, with no drawing in them (tested); `dials.js` every costly effect
- `swing.js` the axe's swing as sums (tested): where the axe, the hands along it and the body are at every moment, when each
  blow lands; `grip.js` lays a person on it: a tool in a closed hand, both hands on the axe, the feet planted
- `walk.js`, `people.js`, `stage.js` the clearing. Trees and ferns are the Flora Library's, the two people the space crew's,
  the windows and orbit the Wormhole Lab's.

`node --test labs/holo-ui/tests/*.test.mjs`. After changing files: `node labs/holo-ui/tools/tags.mjs <the commit now live>` sets
the `?v=` numbers.

## Making a thing yourself: choices, not yet decided

The **Making** window (off as the lab opens; `make.js` is the way in) tries out how the first axe comes to be. **Mathozoic Island makes its first axe with these very files** (`mathozoic-island/src/craft.js`): what the lab has and a page may not,
it hands in as `page` to `makeMaking(A, page)` (`make.js`, its first lines): the ground's height, the things lying about, the one sign, where there is
room to kneel, leaving your own eyes and going back, what is asked, and what is heard. Left out, each is as in the lab.

- What lies on the ground (`ground.js`, places in `spots.js`): stones, sticks and vines. It shows with the sign only, with a glint of light running
  over it, or with its wire rising off it; it is taken by bending down to it, or straight up the beam as you walk.
- What the first axe is made of (`recipes.js`, models in `things.js`): two stones for a sharp stone in the fist, then a handle; a stone and a
  stick; or a stone, a stick and two vines. Each part of a made thing is a model of its own (`Assembly`), a wire until it is there.
- Where it is made: on a page beside what you carry (`makescreen.js`), with your hands, kneeling (`makeground.js`, `makehands.js`), or out of the
  air with the beam run backwards (`makeair.js`). Math on asks on the trees' card, math off fills while E is held.
- What is asked: `making.js`, a draft ladder of fourteen steps in the form of `gathering.js`, its pictures in `makepics.js`. Mathozoic Island asks it for now (its `makesum.js`).

A part leaves the pack as it goes in, and all of them come back if it is put away half made.

## For the game: what you carry

`inventory.js` `makeInventory(A)`, `beam.js` `makeBeam(A)`, `hungry.js` `makeHungry(parent)`, `figure.js` and `grip.js` serve this lab and
Mathozoic Island alike. Each takes what the page hands it (its scenes, its camera, a store, the three numbers: said at the head of each file) and
asks for nothing of this page's. `mathozoic-island/src/carry.js` is the example of a game doing so, and where a game's own calls are.

- A page's own tabs, how much a berry gives and how much of the view it fills: `A.tabs`, `A.gives`, `A.share`, left out here
- `beam.warm(true)`, a picture, `beam.warm(false)`: everything drawn once behind a loading notice
- `fits(store, id, n, onWay)` (logic.js) with `beam.onWay`: what goes in, counting what is still in the air

## For the game: the map

`map.js` `makeMap(A, G)` serves this lab and Mathozoic Island alike. `G` says what there is to show: the land, the marks, the people, the names (all said at
the head of the file); the lab's own is `onMap()` in `main.js`, the game's is `mathozoic-island/src/map.js`.

- The land is either a small one, `{ heightAt, reach }`, made into one mesh (this lab), or a great one, two grids of heights given with
  `M.read(near, far)` when they are ready (`{ n, cell, data }`, a place of water with `WET` added). The graphics card reads a grid by the same sum as
  `maplogic.js` `landAt`; the net it is drawn on is held to the land's own places, so nothing slides as you walk
- **A land that is dark until it is known**: `M.know({ n, cell, data })`, one byte a square (`maplogic.js` `seenAt`); set the picture it gives `.needsUpdate` when the bytes have changed. Never called, all of the land shows
- **Marks of the page's own** on both maps: `G.pins`, with the line drawings `SIGNS` (`signOf('ore')`); `G.goal` a line of light toward a place on the small one; `M.name(i, text, at)` a name that changes; `M.spot(x, z)` where a place comes out
  on the large one; `M.frame({ sees, line, square, base })` how much of the land it shows
- `M.warm(true, camera)`, a picture, `M.warm(false)`: everything drawn once behind a loading notice

## For the game: a question at a tree, a boulder, a bush

`gathering.js` says what to ask, `ask.js` shows it. A game needs these calls and no others.

```js
import { makeStore } from '../../shared/players.js';
import { deal, answer, fix } from '../../mathwood-valley/src/math/gathering.js';
import { makeAsk } from '../../labs/holo-ui/ask.js?v=1';

const store = makeStore({ key: 'mathozoic.players', version: 1, fix, game: 'Mathozoic Island' });
const player = store.load()[0] || store.make('Ada'), card = makeAsk(scene);     // one card for the whole game

function chop(tree) {                                                           // E at a tree
  const q = mathOn ? deal(player, 'tree') : null;                               // 'tree', 'stone' or 'berries'
  card.open({ at: tree.foot, wide: tree.radius, up: 1.45, q, secs: 3,           // q null: the ring, 3 seconds of holding E
    pick: (i, how) => { answer(player, q, i, how); store.save(player); },       // every answer as it is picked
    done: () => fell(tree, q ? q.chops : null),                                 // answered, or the ring is full
    left: () => {} });                                                          // put away: nothing happened
}
// each frame                     (top: pixels of the screen's top the page keeps for itself)
card.update(dt, camera, { W: innerWidth, H: innerHeight, held: keys.has('KeyE'), touch, top: 0 });
// a key, before the game's own:  if (card.press(e.code)) return;               1 to 4, H, Esc
// a press at a ray:  const m = card.card.meet(ray), r = m && card.card.at(m.x, m.y); if (r) card.click(r);
//                    (pointing only: card.card.setHot(r ? r.id : null); a finger held on card.ring counts as `held`)
// walking away: card.shut()      is it up: card.isOpen
```

- **Where it hangs**: beside the thing, right of it, or left of it where only there is room; `who()` in `open` gives the feet of whoever works at it and
  `to` where they are going to stand, and it hangs beside the two of them (`logic.js` `hangBeside`). Upright on a phone it is across the top.
- **Draw order**: the card is drawn over the world, so give it a scene of its own, rendered after the world with the depth cleared.
- **Whose size?** The question's numbers come from the player's level and a seed (`deal(player, kind, { seed })`), never from the
  tree. How much wood it gives, and in how many swings it falls, are the game's: `q.right` is the answer, `q.chops` the number of
  chops a tree's question counts (this lab: `swingsFor(q.chops)`, and `card.count` / `card.fill` for a ring that counts them).
- **A player's levels** are kept with the player, in the shape Mathwood's and Pi Nebula's are: `player.levels` (where they are on
  each ladder), `player.skill` (each kind of math), `player.start` (`'easy'`, `'medium'` or `'hard'`, from the new-player form: where a
  new one begins). `fix` fills them in. `answer` changes the player; saving is the game's. Each game keeps its own players under
  its own key: today a child's levels do not follow them from one game to another.
- **What `answer` says**: `{ right, first, why, moved, step, level, into, count, pct, finding }`. Only the first pick of a question counts
  (`first`), right with Help counts as much off the level as a miss (and the next one is easier), and `moved` is -1, 0 or 1 when the player changed step.
- **Looking at a step**: `make('stone', 7)`, or by its name `make('tree', 'radius', { first: true })`. `PLACE_OF.tree.levels` is the
  ladder. A new step is one row there: its place on the school guide, the numbers it can deal, its words, its slips and its Help.
- **Ore** has three steps already (`'ore'`), laid out and tested, not shown in the lab.

## A person and a tool

`new Grip(person, { ground, tools })` on one of the crew kit's people (either skeleton), made after `addMoves`. `hold(id, make)`
puts a tool in the right hand (or takes it away) over a moment; the fingers close round its handle by its own thickness, and
the arm still swings with the walk. `chop(tree, n, seed)` fells a tree in n blows: the axe follows `swing.js`, the hands follow
the axe, and `before(dt)` says how many blows have just landed, so the chips and the ring's tick come with the edge. `stop()`
lets a blow already coming down land, or eases a draw-back away. A new tool is a row in `TOOLS` (swing.js): its size, its
handle's middle line and thickness, its edge, and where the hands go. A swing seen does about 3 of
the chops the question counts (`swingsFor`, logic.js: one rule for every sum, more chops never take fewer swings), and there are never fewer than 2 swings or more than 6. `besideOf`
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
