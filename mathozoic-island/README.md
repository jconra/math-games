# Mathozoic Island

The game, first slice: the opening walk, then out of the control room's door onto the island among living dinosaurs, in first or third
person, through a day and a night. Not linked from anywhere yet. Open `mathozoic-island/` (`index.html`) from any plain web server.

WASD or the arrows walk, Shift runs, drag looks round, V changes between behind your shoulder and your own eyes, E (or a click on the
sign) opens and shuts the door. On a phone: a stick under the left thumb, look with the right, a tap on the sign, a round button for V.

There is no build step and nothing is copied: the game is three labs in one scene, imported from where they stand.

| from | what |
| --- | --- |
| `labs/wormhole/lab.js` | the rooms, the experiment, what the ball left, the doors, its walls to walk among |
| `labs/dino/island.js` | the land, the plants, the animals, the day and the night, the animals' calls |
| `labs/holo-ui/prompt.js`, `over.js` | the sign at the door, the marker over your partner |
| `pi-nebula/kit/crew.js`, `src/player.js`, `chase.js`, `walls.js`, `moves.js` | the people, their walking, the camera behind you |
| `shared/governor.js`, `quality.js`, `input.js` | what this machine can carry; keys, mouse and touch |

## The files

`src/main.js` owns what a page owns: the one renderer, camera and sun, and the order of things. The rules are in files of their own that
need no page, each with its tests:

- `opening.js` the opening's steps and what each waits for (`STEPS`, `TIMES`)
- `meeting.js` who speaks when round the table, whom everyone looks at. **A line recorded later is dropped in by its name:** when the Sound
  Lab's `dino` project has a patch `DINO — TALK 1` to `DINO — TALK 11`, it plays from that person and its beat lasts as long as it does
- `guide.js` your partner showing the way, `follow.js` your partner coming with you (and standing where they are not in the middle of what
  you see: `inTheWay`), `comes.js` so that they are never left behind (held up, they look for another way with `round.js`; far behind and
  unseen, they go on from your own tracks)
- `control.js` the control room round the test: when you are "in to watch" (anywhere in the room), what your partner does while it charges
  (`through`), and how they come in with you afterwards so that the door can be shut. The charge itself is the lab's: `labs/wormhole/charge.js`
- `behind.js` how far behind you the view may stand: in and out like something with weight, never at once
- `steps.js` turning on the spot with steps, and walk or jog by the speed; `slope.js` feet on sloping ground; `hand.js` your hands to the door
- `stops.js` what stops a walker and the camera outdoors: trunks, animals, water past the waist, ground too steep; and the arm's length
  you and your partner keep between you (`bodies`). (Not boulders: nothing
  draws them yet)
- `door.js` the door by hand and when its sign is shown, `light.js` people in the light of the room
  they stand in (the lab hands it: `lab.lit`), `feet.js` whose foot lands on what
- `quality.js` the governor's tables: every dial of the three labs. The animals may change while you play; the scenery only under the
  flash's white, and while you stand in the control room with its door shut
- `place.js` **where the lab lands and which way its door looks: `PLACE`, one number**
- `sounds.js` which Sound Lab patch is heard when, how loud and how far; `people.js`, `view.js`, `signs.js` the page's pieces

## How it starts, and why there is no second loading screen

The island and the rooms are made at the same time behind three turning rings (moved by the page, so they turn through the longest frame) and
a few quiet words that say what is being made. When both are ready and the conference room's pictures come quickly, the wait lifts
(`behindTheWait`), so no long frame falls in the talk. On a slow machine it lifts 20 seconds after the rooms are ready all the same, and the
rest of the island comes in while the talk goes on, a few milliseconds a frame. If they are not
in when you are both at the window, that moment waits: your partner stands at the console, nothing is frozen. Under the flash's white the
lab is changed and the island drawn a few times from its door, until its frames are steady; only then does the white go.

There is always a shadow picture (whether there is one is built into every material). The governor's "shadows off" keeps the island out of
it: only the lab's own plain shapes and the people are drawn in, or the sun would shine through the lab's walls.

## In the address

`?you=woman` the woman is you, `?q=potato|normal|gaming` pins a tier, `?gov ?govlog ?perf ?auto` the governor's (`shared/GOVERNOR.md`),
`?place=0|1|2` another landing place. For the rigs: `?hold` (no loop: `__game.step(dt)`, `__game.draw()`), `?worker=0` (the animals on the
page itself, for films), `?at=follow|window|dark|door|out`, `?hour=`, `?quick` (no talk).

## After merging

    node mathozoic-island/tools/tags.mjs origin/main    # the version numbers; says if a lab's number has moved on from the one asked for here
    node --test mathozoic-island/tests/*.test.mjs

## Not in this slice

A start menu, saving, inventory, gathering, maps, hunger, crafting, building, animals that notice people.
