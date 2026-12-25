# The governor: giving a game one of its own

`shared/governor.js` watches how fast a game really runs on this machine and turns the game's dials: up while there is room,
down when there isn't. Its rules, in the words they came from, are at the top of that file. It knows nothing of any game.
A game hands it tables. Mathwood Valley's (`mathwood-valley/world/governor.js`) are the big example; a small one is below.

## What a game hands over

1. **Where it remembers** (`memoryFor` in `shared/quality.js`): two names in the browser's storage, and the names of the two
   lanes. Use names no other game has. Then no game ever reads another's rungs or chosen tier.
2. **Its dials.** Every costly thing hangs on one: shadows, plants, how far out models are drawn, how many animals. A dial has
   levels, the cheapest first. At the lowest level of every dial the game must still work and still read.
3. **Which lane each dial is in.**
   - The **fast lane** turns while playing. Put a dial here only if the system that owns it can make the change unseen: a new
     animal walks in from out of view, one too many goes once nobody is looking. The governor only says the level. The
     system gets there in its own time.
   - The **slow lane** turns only behind a curtain. Shadows, plants and resolution belong here. The system makes the whole
     change at once when told, so nothing fills in after the curtain lifts.
   - An effect that is hidden most of the time (the sparks of a screen that is folded away) can sit in the fast lane too, if
     its owner waits until it is hidden.
4. **A ladder for each lane**: the order going up. Going down is the same, backwards. Each step turns one dial up one level.
   The marks `'|normal'` and `'|gaming'` say where those tiers start. Potato is always every dial at its lowest.
5. **Its curtains**: the moments that hide a change, by the names `G.scene()` will say. Everything else is `'play'`.
   - `{ steps: true }` on one means the game is drawn there without its fast lane (a title screen), and the slow lane walks up
     and down there by the frame rate.
   - A name the governor was never told hides nothing: it counts as play, and the console says so once.
6. **Which dials wait** (`waits`): a slow-lane dial that can't change behind every curtain, with the ones it can. Changing the
   resolution blanks the canvas until the next frame is drawn, so it needs a curtain where the game is still being drawn. If
   none of its curtains comes, it changes on the next load.

A table that can't work is refused as the game starts, with the reason: a dial no ladder reaches, a step that skips a level,
a curtain that doesn't exist, a lane named like one of the governor's own words.

## From the labs' dials

The labs hang their effects on dials shaped `{ name, steps, set(step) }`, each heard with `on(name, fn)`, and an `ORDER` that
says what to give up first (`labs/holo-ui/dials.js`). `dialsFrom` turns such a table into the governor's dials and ladders:

- `dialsFrom({ dials: DIALS, order: ORDER, lanes: { scenery: [...], animals: [...] } })` gives `{ dials, ladders, follow }`.
- `follow(G)` has the governor turn the labs' own dials, so the systems that listen with `on(name, fn)` need no change. After
  that nothing else should turn them (not `setTier`): a tier picked by hand goes through `G.pin`.
- Coming down from gaming, each dial in turn goes back to its normal step, the first in the order first. From normal, each in
  turn goes to its lowest. Steps past a dial's gaming one go before any of that.
- A dial with `tiers` uses them, `[potato, normal, gaming]`; potato must be 0. Without, normal is the middle step and gaming
  the highest.
- Several labs at once: one table and one order of them all, `{ ...HOLO, ...ISLAND }`. Their names must differ.

For an order that weaves dials together, as Mathwood's does, write the ladders by hand.

## A worked example

An island game, in four small files. Its animals are the fast lane. Its curtains are a hologram screen open with the game
paused, the full-screen map, and the control room with its door shut. (`shared/tests/governor.test.mjs` runs these files as
they stand here.)

```js
// island/quality.js: apart, because the renderer needs it before anything else
import { memoryFor } from '../shared/quality.js';
export const MEMORY = memoryFor({ rungs: 'island.governor', choice: 'island.quality', lanes: { slow: 'scenery', fast: 'animals' } });
```

```js
// island/dials.js: every costly thing, in the labs' shape
const heard = {};
const dial = (name, label, steps, values, tiers) => {
  const d = { name, label, steps, values, tiers, step: 0, get value() { return values[d.step]; },
    set(step) { if (step === d.step) return; d.step = step; for (const fn of heard[name] || []) fn(d.value, step); } };
  return [name, d];
};
export const DIALS = Object.fromEntries([
  dial('sharpness', 'Resolution', ['0.75x', '1x', '1.5x', '2x'], [0.75, 1, 1.5, 2], [0, 1, 3]),
  dial('shadows', 'Shadows', ['off', 'near', 'far'], [0, 40, 90], [0, 1, 2]),
  dial('plants', 'Plants', ['few', 'some', 'many', 'jungle'], [500, 4000, 12000, 30000], [0, 1, 2]),
  dial('reach', 'Models out to', ['40 m', '120 m', '250 m'], [40, 120, 250], [0, 1, 2]),
  dial('drawn', 'Animals in full', ['4', '8', '14', '24'], [4, 8, 14, 24], [0, 1, 2]),
]);
export const ORDER = ['plants', 'shadows', 'reach', 'drawn', 'sharpness'];   // the first given up first
export function on(name, fn) { (heard[name] ||= []).push(fn); fn(DIALS[name].value, DIALS[name].step); }
```

```js
// island/governor.js: the tables handed over
import { governorFor, dialsFrom } from '../shared/governor.js';
import { MEMORY } from './quality.js';
import { DIALS, ORDER } from './dials.js';
export const TABLES = dialsFrom({ dials: DIALS, order: ORDER, lanes: { scenery: ['sharpness', 'shadows', 'plants', 'reach'], animals: ['drawn'] } });
export const K = governorFor({
  memory: MEMORY, dials: TABLES.dials, ladders: TABLES.ladders,
  curtains: { title: { steps: true }, hologram: {}, map: {}, controlRoom: {} },
  waits: { sharpness: ['title', 'controlRoom'] },   // (drawn there; behind the hologram and the map nothing is)
  handle: 'ISLANDGOV',
});
```

```js
// island/main.js: made once the renderer is there: new THREE.WebGLRenderer({ antialias: MEMORY.wantAntialias() })
import { MEMORY } from './quality.js';
import { K, TABLES } from './governor.js';
import { DIALS } from './dials.js';
export function start(renderer, island) {
  const quality = MEMORY.chooseTier(renderer);   // quality.tier: the band for whatever can only be chosen at load
  const G = K.makeGovernor({ renderer, quality });
  // this screen has no more than its own pixels: the steps past them are skipped
  const most = DIALS.sharpness.values.findIndex((x) => x >= devicePixelRatio);
  if (most >= 0) G.limit('sharpness', most, 'this screen has no more pixels');
  TABLES.follow(G);                              // from now on the governor turns DIALS
  const world = { render: () => island.draw() };
  G.attach(world);                               // only frames drawn through world.render are measured
  G.scene = () => (island.onTitle ? 'title' : island.screenOpen ? 'hologram' : island.mapOpen ? 'map'
    : island.inControlRoom && island.doorShut ? 'controlRoom' : 'play');
  function frame() {                             // the game's own frame
    const t0 = performance.now();
    if (!island.screenOpen && !island.mapOpen) { island.update(); world.render(); }
    G.work(t0);                                  // the frame's own work: all of it, update and drawing
  }
  return { G, quality, world, frame };
}
```

The animals keep the fast lane's rule themselves. Their system listens, `on('drawn', (most) => { herd.most = most; })`, and
each frame brings one in, or lets one go, only where the camera can't see it.

## Hooks a game must not forget

- **`G.attach(world)`** and draw only through `world.render()`. Without it no frame is measured and nothing ever changes.
- **`G.work(t0)`** at the end of each frame. On a 60 Hz screen the governor adds nothing until it knows the frame's work.
- **`G.scene`**. Left alone it says `'play'`, and the slow lane never moves until the next load.
- **What needs a reload** (the land's mesh, the screen's smoothing) is chosen from `quality.tier` at load. If this load lacks
  something a dial would turn, say so: `G.limit('shadows', 0, 'no shadow map in this load', true)`. The next load, in the
  band the governor climbed to, has it. `reload: { ... }` in the tables is a place to list these; the governor only keeps it.
- **After a lost graphics context**, call `runRestored()` (`shared/gfxrestore.js`) on `webglcontextrestored`, once three has
  set itself up again. The governor's GPU timer is one of the things it makes again.
- **The graphics choice in a menu**: `G.pin('potato' | 'normal' | 'gaming')`, or `G.pin(null)` for Auto. `G.state()` says what
  is on now: `auto`, `pinned`, the two rungs, `nextBand` (the tier the next load will be) and more. `K.rungWords(rung)` puts a
  slow-lane rung in plain words. Mathwood's row is `src/ui/graphics.js`.
- **`heardFirst`**: if the game's costly systems come in a while after play starts, name a dial one of them listens to.
  Nothing is remembered from play until it does.

## In the address

| switch | does |
| --- | --- |
| `?gov=potato`, `normal`, `gaming` | start at that tier's rungs, on Auto |
| `?gov=12,6` | start at those rungs: the slow lane's, then the fast lane's |
| `?gov=off` | pinned at the tier the game loaded with |
| `?q=potato`, `normal`, `gaming` | that tier, pinned (reload settings too) |
| `?q=normal&auto` | load as that tier, then let the governor walk |
| `?govlog` | each change, and why, in the console |
| `?perf` | the overlay: the rate, both rungs, the rules as they stand on this screen, the last change, every dial |

In the overlay `~` marks a dial waiting for its curtain, `*` one held back until a reload, `°` one nothing listens to.
The governor is on `window` under the game's `handle` (Mathwood's is `MVGOV`): `ISLANDGOV.state()` in the console, and for
rigs `.set(slow, fast)`, `.dev.hold(true)`, `.dev.dial(name, level)`, `.dev.samples(seconds)`.

## Trying it without a browser

`shared/tests/pretend.mjs` is a machine that isn't there: its own clock and screen, and frames as long as the rungs make them.
Half an hour of play takes under a second. `shared/tests/governor.test.mjs` uses it on two made-up games:
`node --test shared/tests/*.test.mjs`.

## The files

- `governor.js`: the rules, the numbers (`RULES`; a game's own copy is `K.GOV`, changed with `rules: { ... }`), `governorFor`,
  `dialsFrom`
- `quality.js`: the three tiers, how a machine's is picked, and a game's memory (`memoryFor`)
- `gpumem.js`: how much of the graphics card's memory the page holds (the overlay shows it)
- `gfxrestore.js`: what must be made again after a lost graphics context
