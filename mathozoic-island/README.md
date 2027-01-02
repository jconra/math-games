# Mathozoic Island

The game, first slice: the opening walk, then out of the control room's door onto the island among living dinosaurs, in first or third
person, through a day and a night. Not linked from anywhere yet. Open `mathozoic-island/` (`index.html`) from any plain web server.

WASD or the arrows walk (and move the view while you plan), Shift runs, drag looks round, V (or the wheel, all the way in) changes between behind you and your own eyes, E (or a click on the
sign) opens and shuts the door. On a phone: a stick under the left thumb, look with the right, a tap on the sign, a round button for V.
Once the lab has landed: I or Tab (on a phone the round button with the bag) raises what you carry and folds it away, Esc or a click beside
it folds it too, 1 to 5 take a tool in your hand and put it away. You can walk with it up.
E (or a click, or a tap, on the sign) at a tree, a boulder, a berry bush or fresh water: see Gathering, below.

There is no build step and nothing is copied: the game is three labs in one scene, imported from where they stand.

| from | what |
| --- | --- |
| `labs/wormhole/lab.js` | the rooms, the experiment, what the ball left, the doors, its walls to walk among |
| `labs/dino/island.js` | the land, the plants, the animals, the day and the night, the animals' calls |
| `labs/holo-ui/prompt.js`, `over.js` | the sign at the door, the marker over your partner |
| `labs/holo-ui/logic.js`, `inventory.js`, `figure.js`, `beam.js`, `hungry.js`, `grip.js` | things and weights, the inventory, you as lines, the storage bar and its beam, "Hungry", a tool in a closed hand |
| `labs/holo-ui/ask.js`, `swing.js` | the question's card, the ring for math off, where an axe's blow goes |
| `mathwood-valley/src/math/gathering.js` | the questions, at each player's own step, and what becomes of an answer |
| `feedpick.js` | which question for a handful or a meal: those asked one after another are about as hard as each other, by the sum itself |
| `sit.js`, `seat.js` | X: sit down where you stand, turned to a fire that is near; X or walking gets you up. `seat.js` is the sitting itself, your partner's by the campfire too |
| `berrysum.js` | the question at a berry bush, about that very bush: its own number of berries, on a branch, branch by branch, picked, not ripe, shared out (the step is still `gathering.js`'s; `tests/berrysum.test.mjs`) |
| `pi-nebula/src/pets/petpose.js` | the stoop: a hand to the water, a hand in a bush |
| `shared/players.js` | the save |
| `pi-nebula/kit/crew.js`, `src/player.js`, `chase.js`, `walls.js`, `moves.js` | the people, their walking, the camera behind you |
| `shared/governor.js`, `quality.js`, `input.js` | what this machine can carry; keys, mouse and touch |

## The files

`src/main.js` owns what a page owns: the one renderer, camera and sun, and the order of things. The rules are in files of their own that
need no page, each with its tests:

- `talkview.js` the view in that talk: whoever speaks is in the picture; it turns to them slowly, till your own first look round
- `opening.js` the opening's steps and what each waits for (`STEPS`, `TIMES`)
- `meeting.js` who speaks when round the table, whom everyone looks at: four lines, each a sound by its short name in `sounds.js`, played from the
  speaker's mouth as their turn begins; the turn lasts as long as the line and a breath. The number each clock shows in the last seconds goes by the
  spoken "three, two, one" (`COUNT` in `labs/wormhole/charge.js`: the word's moments in that recording; a new recording needs its own)
- `start.js` the page's first script, `stage.js` what it hands to `main.js`; `slides.js` **every slide and every word on them, a plain list** (a saved game's too);
  `deck.js` their rules (what is chosen, when the last may be left), `slidepaint.js` how they look, `risksigns.js` the safety briefing's signs in lines, `machine.js` the machine in light beside them (`screen.js` `standsFor`: on the line from the eye to the slide's glow, so it stands round it from every chair)
- `guide.js` your partner showing the way, `follow.js` your partner coming with you (and standing where they are not in the middle of what
  you see: `inTheWay`), `comes.js` so that they are never left behind (held up, they look for another way with `round.js`; far behind and
  unseen, they go on from your own tracks); `roundus.js` where they do not go: through the legs or the ladder of the animal you ride (`beside`), and between the view and you (`freeView`: if they are there, out by the quickest way)
- `control.js` the control room and its door (after you: your partner steps out of a doorway you mean to go through) round the test: when you are "in to watch" (anywhere in the room), what your partner does while it charges
  (`through`), and how they come in with you afterwards so that the door can be shut. The charge itself is the lab's: `labs/wormhole/charge.js`
- `behind.js` how far behind you the view may stand: in and out like something with weight, never at once. An animal that comes between you and it, or round it, is seen through (`labs/dino/seethrough.js`: a fifth of it stays, a
  quarter of a second there and back; its saddle, its packs and the loop of a lead rope go with it, but a saddle somebody sits in stays; of one that is yours far more is left, `SEEN.mine`, so that it is never gone from your picture), and the view stands before one it would be in (`ways.past`); only one close behind your back is seen through from inside, so that you stay in the picture; from one of your own there it goes out on the far side (`ways.beyond`), and as you get on, get down or saddle it the view comes round to your side of it (`mount.js viewFrom`)
- `steps.js` turning on the spot with steps (stopped in mid stride, both feet are brought home first), and walk or jog by the speed; `slope.js` feet on sloping ground, an upright back over them, and climbing: leaned into the hill, the steps shorter (with a weapon up the legs alone follow the ground, or the aim would move); `hand.js` your hands to the door
- `stops.js` what stops a walker outdoors: trunks, stumps, felled trees, boulders and their pieces, animals and their heads (`pastFaces`: along a cheek, never into a face), water past the waist, ground too steep (felt over a stride ahead), and
  indoors a bar at the height of your head; what the view behind you comes in for (never a trunk); and the arm's length you and your partner
  keep between you (`bodies`)
- `door.js` the door by hand and when its sign is shown, `light.js` people in the light of the room
  they stand in (the lab hands it: `lab.lit`), `feet.js` whose foot lands on what
- `quality.js` the governor's tables: every dial of the three labs. The animals may change while you play; the scenery only under the
  flash's white, and while you stand in the control room with its door shut
- `place.js` where the lab lands and which way its door looks: a new game at one of the places kept in `labs/dino/clearing.js` `LANDING`, picked
  at random; a saved game where it was made
- `carry.js` what you carry: the inventory, the tool in your hand, the bar and the beam, and the calls below; `ground.js` what you put down
- `gather.js` gathering: the sign, the card or the ring, the walk to where you work, the blows, the fall, the taking, your partner standing clear.
- `holdsign.js` a press on a sign that says "Hold": the work, or the start of a look round (the sign stands where a hand goes to turn the view)
  `reach.js` its rules as plain sums (what is in front of you, what a thing gives, which way a tree goes over), `bite.js` how deep
  the notch in the trunk is at each blow (the island cuts it), `stand.js` where to stand at a boulder: clear of it, an axe's reach from its face, `bend.js` the stoop to water and bush, `arms.js` your own hands seen through your own eyes
- `needs.js` food and water by the island's clock, and a hungry or thirsty walk (slower under 25 of either; the word, "Hungry" or "Thirsty", stands beside its number with what you carry)
- `save.js` the save: its shape, the tidy-up of an older or a damaged one, and when it saves
- `rules.js` **every number nobody has decided yet**, each a named stand-in: how much you can carry, what you step out with, how fast food and
  water go and what gives them back, where "Hungry" shows, how often it saves, what a tree, a boulder and a bush give, how many swings with the
  math off, what splits a boulder, whether the island waits while a question is up
- `sounds.js` which Sound Lab patch is heard when, how loud and how far; `people.js`, `view.js`, `signs.js` the page's pieces

## How it starts

**A new game** shows the conference room from your seat, the first slide on its screen, before anything else is asked for (`start.js`). It asks for as
little as it can: three.js, one room saved ready (`labs/wormhole/oneroom.js`), its projector and the slides; `node mathozoic-island/tools/first.mjs`
lists the files and a test holds the list down. `index.html` names them all so that the browser asks for them at once; `tools/tags.mjs` keeps that list.
The turning rings show only if the room takes longer than a second. Only when the room is on the screen is `main.js` asked for. It makes everything
else on the same renderer behind the slides (`STAGE.frame`: what it draws meanwhile is never seen), and calls `STAGE.ready` when the island and the
rooms are made and pictures come quickly. The last slide says how far that is and can't be left before it: so going on never drops into a wait. Then
the view goes from the seat to behind you, the slide on the screen gives way to the countdown, the lamps come up, and the talk begins.

Measured on the desk this was written at (2026-12-25, middle of five starts): the first slide 0.75 s after the page is asked for, 0.9 s with nothing
stored, 3.0 s with a processor four times slower on a phone's line; everything made at 20, 21 and 108 s. Behind the slides three pieces of work hold the
picture for more than a second: the flora library's bark (about 2.7 s in), the plants laid out while the first people are made (11.5 s) and the shadows' programs (19.8 s).

- **The slides**, in this order (`slides.js`): Test 41, what today's test is, who you are, who goes with you, everything is
  ready. The people take six seconds to come in, so what is read comes first. There is no slide about the math: `?math=0` says it
- **Who you are, and who goes with you, is picked round the table** ("Who you are", below), and nothing waits for it: `main.js` asks `STAGE.chosen()` as soon as
  everyone sits there and is given the two who are offered then. On the last slide, if two others were picked or anybody was changed, `STAGE.recast(two)` puts them
  in (`People.recast`, `carry.recast`, `gather.recast`: about a second). So the way back to the people is open until the last slide is left
- **While somebody is gone up to or has just been changed the long work waits** (`start.js` `HOLD`, for `main.js`'s turns and, by `labs/dino/steps.js` `WAITS`, the
  island's): two and a half seconds on end at most
- `?you=man|woman` (who is offered first: Sam or Mara), `?math=0` and `?scare=friendly|adventure|scary` are where the choices start from
- **How scary it is** is not asked at the start: a new island begins with `RULES.scare` (Adventure), the menu changes it at any time, and it is kept in the save (`scare`; `main.js` `scare()` and `__game.plain().scare` say it). Friendly: it is
  always day (`scare.js` `shownHour`: the sun swings between eight and four, and the island's own clock runs on). The weather goes by it too ("The weather", below); nothing hunts you by it yet
- **The number on the last slide** is a guess between two steps (`deck.js` `far`), at the pace this machine has shown so far; the steps' shares of the whole
  are `SHARE` there
- **A saved game** opens on the same room with a slide of its own, "Welcome back": Continue, or New game. Its island is made meanwhile; as soon as it is, the white
  of the experiment takes you to it (`start.js` `whiten`). New game opens the page again with `?new=again`, which is taken out of the address at once; until the new game is saved for
  the first time, opening the page once more, or going back from the first slide, has "Welcome back" again. Nobody's island is ever written over
- **More than one saved game**: the same slide with a card for each (`slides.js` `backFor`, drawn by `gamespaint.js`): who you are and who goes with you, the name, the day, the sign of how
  risky it is; the one played last is first and lit, and is the one whose island is made meanwhile. Another card opens the page again with `?play=<their id>` (out of the address at once), and goes
  straight on to "Opening the way back". The small x of a card, or Delete, asks "Give up Sam's island?" over them all, with two buttons, Give it up and Keep it. Held upright the cards lie two and two in the middle of the sheet and the view goes nearer, to just them (`gamespaint.js` MIDDLE). Six are kept (`rules.js` `save.games`): then
  "New game" says so, and `?new` comes to this slide too
- **`?at=`, `?quick` and `?hold` have no slides**: `main.js` at once, behind the turning rings. When the island and the rooms are ready and
  the pictures come quickly the wait lifts (`behindTheWait`), on a slow machine 20 seconds after the rooms are ready all the same

### What keeps the wait short

- **The long sums that need no three.js are made by workers** (`labs/dino/ahead.js`, at most four, fewer on a small processor or in Potato): where every plant stands, the
  leaves' and the bark's pictures, each plant grown, the water's and the ground's pictures, the fire's; and which boxes of the lab are filled (`labs/wormhole/voxelwork.js`). Each
  has its maker on the page too, so where there is no worker nothing is missing, it only takes longer. A worker has no import map: what it loads may name no three.js (a test looks)
- **The graphics card is waited for without the page standing still** (`labs/dino/gpuwait.js`): every program asked for before it is needed and in one go, and `done` instead of reading
  a pixel back. A new thing that is drawn for the first time while the game runs should ask with `programs` first (`stations.js` `shown`)
- **All the code is asked for in one go**, in a saved game once the first picture is up, in a new one when the people sit at the table (their files are wanted sooner): the list `rest` in `index.html`, kept by `tools/tags.mjs` as the first one is. The animals' models (37 MB)
  and, in a saved game, the files of the two of you are asked for at the start too
- **A saved game makes the lab only as it is left after the experiment** (`main.js` `OVER`, `lab.js` `over`); the whole one, which only the way home shows again, is made some seconds after
  you are out (`lab.whole`), or first of all where the way is open already
- **What is long to make and comes out the same every time is kept in the browser's own store** (`src/keeping.js`, `shared/kept.js`, IndexedDB `mathozoic.kept`), written some ten seconds after you are outside, and
  found again by the next "Welcome back": what the lab's shiny things mirror, the far animals' pictures, the crew's hair fitted to their heads and arms to their seats, and the texts of the graphics card's programs, which
  `src/start.js` has made while the card has nothing else to do yet (`shared/links.js`). Each hangs on the files it is made by (their `?v=`; for `pi-nebula/`, which has none, the files' sizes or their very text): changed,
  it is made anew. Without a store, or with nothing in it, everything is made as in a first game. `?kept=0`: nothing found, nothing kept. A new thing of this kind: `keeping.js`, one more name
- **What is not in sight from where you come out is handed to the graphics card some seconds later** (`island.js` `unseen`), three things at a time, each long before it can be seen: `firstLook` goes by the eye it is given
- **"Welcome back" loads no more of the conference room than is seen from your seat**; a new game, whose view goes round the table, has the rest of it too
- `?glsl=1` has the graphics card's own messages looked at (`0`: not): players' games do not ask, headless browsers do. `__game.isle.aside` says which sums came to nothing (`missed`) and when each was there (`log`)

## Who you are

The people round the conference table are who you can be. On "Who are you today?" the view draws back to all of them, each one's name and title over their head
(`nametags.js`), and the screen says only the question and how: an arrow, or a click on a person, takes the view up to them, and only then the projector shows
their name, their title, and one thing at a time to change, Skin, Face or Hair, in large pictures; under the hair's styles a row of its colours. One press takes the one whose name is lit, as they are. Then your
partner, the same way: two presses and both are picked. Before they have come in a press takes nobody. (On a phone held upright the view goes straight up to the one offered.) Plain rules without a page, each with its tests (`tests/who.test.mjs`):

- `cast.js` everyone at the table: chair, clothes, head, hair; a saved look made one this build can make. **Who may be picked, the names, the titles and what can be
  changed are `rules.js` `who`**
- `pick.js` the picking itself; `pickpaint.js` its page on the screen
- `closeup.js` where the view stands for someone, worked out for any window's shape: the whole screen and their face in the picture, nobody before either, other people's backs out of the middle of it (held upright: those in the way are not drawn); and the way there
- `tagplaces.js` where each name goes: over its person, or moved aside with a thin line down to them where it would lie on another name, on the screen, on a face or across
  somebody who has none (who could be taken for them)
- `chairs.js` how each chair is got up from; up from it you turn to the two who speak, and look at whoever says something till your first step
- `resting.js` how the hands lie of everybody who sits there: in the lap and on the legs (the table is out of reach), the fingers bent, each in a way of their own; a test keeps any two apart.
  Somebody new at the table needs their own there

and with a page: `picking.js` the view, the keys, the mouse, the thumb; `table.js` the people, made right after the first picture, before anything else of the game (all seven
are there about six seconds after it, and the rest of the game is made some five seconds later than if it went first), and handed to the game as they are; `pictures.js` everyone's photograph, shown until they are there, and made lighter before it is put on the screen, which takes light away (brown hair came out black); `rising.js` you, and later your partner,
up out of the chair.

**The photographs** (`assets/who/`) are made by `node mathozoic-island/tools/portraits.mjs` from the very same people: again whenever `rules.js` `who`, `cast.js` or the crew
kit has changed (a test says so). One file for each person with each head, asked for when it is first shown.
The hair in them is black, and beside each lies the light that hair gives back (and the brows and beard): `pictures.js` `dye` lays the colour picked on it, so that eleven colours need no more pictures.

**The colour of the hair** is `rules.js` `who.tints`, kept as `tint` in a look (null: their own). Brows and beard take it too: they are painted on the heads, and `pi-nebula/kit/crew.js` `FACE_HAIR` lays it over them by a picture of where they are
(`crew.json` `faceHair`), only for a page that sets `lib.faceHair` and a person whose colours say `brows`. Another style, face or skin keeps the colour.

Keys: left and right to the next person, Space or Enter takes them, 1 to 5 go up to one of them; up and down nearer and back; C, F, H, V, N change skin, face, hair,
the hair's colour and the name (Shift: the other way round).

If the island is not in when you are both at the window, that moment waits: your partner stands at the console, nothing is frozen. Under the
flash's white the lab is changed and the island drawn a few times from its door, until its frames are steady; only then does the white go.

There is always a shadow picture (whether there is one is built into every material). The governor's "shadows off" keeps the island out of
it: only the lab's own plain shapes and the people are drawn in, or the sun would shine through the lab's walls.

## Gathering

Walk up to a tree with a wooden trunk, a boulder of 1.2 to 9 metres, a bush with ripe berries or fresh water. One sign says what can be done
there, for one thing at a time; the door's own sign comes first. E takes the best axe to hand by itself. You step to where the blows are seen
from behind you, and the question opens on a card beside the thing. Nothing waits meanwhile: the island goes on, and you can walk
away. A wrong answer is another try. The right one sets you swinging, one heavy swing for each three chops; the tree falls away from you, its
trunk goes up the beam and the stump stays. With the math off you hold the key while a ring fills, and the rest is the same;
let go and the blows done stay done.
From the key to the first blow is about a second and a quarter: the last step, the turn and the tool going up are one movement (`gather.js`
`LUNGE`, `QUICK`, `NEAR_BY`), and at a stone a place close by is taken before a better view of the blow (`stand.js` `close`). The ring stands beside
you and the thing you work on, never over your head and hands, at every station too (`ask.you`, `ringBeside` in `labs/holo-ui/logic.js`). A hint
("Press C to make a spear") is never said in the place of a sign: at the foot of the screen then, or on a narrow one when the sign has gone.

- **What a thing gives is by its own size**, never by the answer nor by whether the math is on
- **A stone axe cuts only thin trees** (`rules.js` `cuts`); at a thicker one the sign says "Needs a better axe". An iron axe cuts any tree, in half the swings
- **A boulder takes a pick** (`rules.js` `splits`), swung as one: over the shoulder and down, the point into the stone (`labs/holo-ui/swing.js` `WAYS`). It gives big stones and a few small ones. With no pick
  the sign says what one takes ("Needs a pick: 2 stones, 1 stick, 2 vines")
- **Walk off and it is let go of**, at any moment before the last blow, and you can walk while the tree is still falling. A tree begun keeps its cut and its count, on another day too (`begun` in the save). A question put away is the same one when you come back; one answered is
  not asked again for that thing
- **A full pack**: what fits goes up, the rest lies where it fell with a sign over it. "Full" shows before you begin if nothing would fit
- **On a phone on its side** (lower than 560 and wider than high: `lowOf` in `labs/holo-ui/low.js`) what you carry, Make, your animals, the eggs, the settings and "Tell us" each have a shape of their own, as
  wide as the screen: no word under 9 points, nothing to press under 44, tabs a thumb high and an x to shut it. With the browser's own bar over it (340 high) the parts stand closer before they get smaller.
  What the thumbs do is a tab of the settings there. A new page beside them (`lightpage.js` `makePage`) paints by `P.low` for that shape; `tests/low.test.mjs` holds the sizes
- **What hangs in the room, on a phone on its side**: the power board (`across` in `powerboard.js`) and the radio desk's page (`low` in `homepage.js`, `small()` in `home.js`) are as wide as the screen there too (`lowOf` with `{ top: 0, high: 364 }`: they have no tabs).
  Your partner's order sheet has wider squares and says why they can't on two lines (`short` in `ordersheet.js`). The question card may there cover some of you rather than be small (`LEAST` in `labs/holo-ui/ask.js`), and its little crosses answer a thumb 44 points wide
- **The first time something is in your pack**, and whenever it is full, a line says which key opens it; opened when full, the heaviest thing is chosen already. What you have just put
  down comes last among the things at hand until you step away from it, so the tree you made room for is still the one E chops
- **The card hangs beside you and the thing**, over neither; the line, the bar and the help line keep off it, and off each other
- **What you have put down** is seen among the ferns: the leaves between it and your eyes make way (`setLies`, the island's)
- **Where the blow goes** is where the island cuts that tree, 0.4 to 1.2 metres over your feet. A tree cut higher than that (2 of 230 round the
  first three landing places) has no sign
- **What is still lying when the page is shut** is there as logs or stones by the stump when it is opened again: the island keeps the stump, not
  the trunk
- **Your partner's lines** are recordings, by a short name (`sounds.js` `LINES`): `say('look out', { at })` plays one from their mouth, never over
  another, and answers null when it cannot. They are fetched two at a time once you are out, danger's first. What goes on (rain, a wheel, a fire) is
  kept with `keep(id, name, { at, k, values })` every frame and goes when nobody asks for it any more; a crank and a wheel take a `speed`
- **Sounds** are the Sound Lab's, each on the frame its action shows (`sounds.js` `SOUNDS`, its table's own distances): the crack is cut as the
  tree lands, the ring's as the key is let go. The slides have a few of their own (`STAGE.sounds`: made by `start.js` straight after the first picture, never
  before it; `main.js` goes on with the same ones)
- **Sounds that go on** (`sounds.keep(id, name, { at, k, values: { speed } })`, asked for each frame): a canoe's bottom on the bank and the water along it, a torch, a campfire, the turret's motor, a hanging bridge. `speed`, 0 to 1, is how fast the thing
  goes at that moment (the flame's flutter, the motor's pitch), so the sound follows the picture and stops with it. A name the lab has no patch for yet is passed over in silence, in `play` and in `keep`
- **A sound with its weight inside it** is asked for that much earlier: the turret's push 0.19 s before its rings (`turret.js` `DRAWS`), a big animal lying down 0.32 s before its body is on the ground. What is underfoot is `surfaceOf` (`feet.js`): `boards: 'hanging'` is a bridge that gives under you

`__game.gather` in the console: `job` (what you are at), `near` and `sign`, `felled` (what is down and not yet taken), `math` (true, false),
`stands(thing)` where you would stand for it, `letGo()`.

## Picking up, and the first axe

You step out with nothing. Stones, sticks and vines lie loose on the island (`isle.near().loose`, `labs/dino/README.md`), and the first axe is made of them. All of it is asked for once the door
has been pushed open (`main.js` `crafting`, one block), as the planning is. Every choice nobody has made yet is `rules.js` `make`, and each has a word in the address.

- `loose.js` picking up: the one sign says "Take the stone"; E, a click or a tap, and the thing leaves the ground, its own wire stands there and goes up the beam. You never stop walking and nothing is
  asked. A stone, a stick or a vine you put down yourself has the same sign and the same looks (`lie.js`). The glint of light over a loose thing is hidden while a wall,
  a trunk, a boulder or a person stands before it. While you have no axe, what lies there comes before the tree or the boulder it lies at
- `parts.js` the plain sums: what an axe still wants ("1 more vine"), what can be made next, whether it will fit. **The axe you make is the game's `axe`**: the lab has a name of its own for the axe
  of each set of parts, and `LOOKS` in this file is the one place where they become one thing; `made.js` gives it the made axe's looks, wherever it is drawn
- `craft.js` making: the Hologram UI Lab's (`labs/holo-ui/make.js`, its three ways), given this game's person, pack, card, sign, view and island. C begins it anywhere, a tree or a boulder offers it once
  you have the parts, and "Make" stands beside "Carrying" in the pack. It is one of `gather.more`. Put away half made (C, Esc, walking off, the pack or the plan opened, an animal coming near) every part is
  back in the pack; the save counts the parts of a thing under way as in the pack
- Kneeling: it looks for level, open ground first, a step or two off if need be (`stand`); each foot goes to the ground under it; your partner stands clear and watches; the leaves over the work make way
- `makesum.js` the one place that asks: the lab's draft ladder at the step the child is on at the trees (only read). An answered question stays answered until the thing is made
- `turns.js` which question has its turn: the hardest a child is ready for every other time, the two below it in between, never the same numbers again while others were not asked. One for the whole game, `G.turns`: hand it on with `{ grade: G.grade(), turns: G.turns }` (buildings, batches, planting, the miner's box, the wire, orders); by hand a thing keeps its own
- Its five sounds are asked for by name and passed over till the Sound Lab has them (`sounds.js`). Its dials are `loose` and `looseGlint` in `quality.js`

`__game.craft` in the console: `start()`, `close()`, `K` (the lab's own handle), `danger()`.

### What else is made by hand

An axe, a pick, a spear, a rope and a torch, all down on one knee: the page "Make" beside "Carrying" shows each with its parts, and C with the pack shut makes the last one again or the first that can be made. The
tools are the game's maker's own models (`labs/holo-ui/histools.js`); how each is held is `held.js`, how each looks as a wire in a slot `goodslook.js`.

## Digging ore

There are places on the island where iron, copper and sulfur are dug (`labs/dino/README.md`, "Where ore is dug"): iron a few minutes' walk from wherever the lab came down, copper further, sulfur further still.
With a pick the sign says "Dig iron". The question, the walk to the end of the seam that is being worked, the pick's blow and your partner are `gather.js`'s, as at a boulder; `ore.js` has what a blow does to
the rock, the lumps that fall out of the seam (`hop.js`) and go up the beam once they lie, and the places you have come near, which are on the map from then on. What does not fit stays as a heap.

- A stone pick gives 4 lumps a time, an iron one 8 in half the swings (`rules_ore.js`); a place holds 400 (`labs/dino/ore.js` `HOLDS`). All stand-ins
- The seam is eaten back a little each time and never grows again; the island keeps it (`isle.saved().ore`)
- Something else that digs (a machine) calls `isle.dig(id, n)` and throws its own lumps

`__game.systems.of.ore` in the console: `sites()`, `found`.

## Fishing

By the bank of any river, lake or sea that has fish, three to six of them hang and turn under the surface (`shoal.js`), off as you run or splash in, back as you stand still. How many there are is the
island's own (`labs/dino/README.md`, "Fish"): what you take is out of that very water and grows again there; the island's animals are always left half (`KEEP`), and then the sign says "No more fish here for now".
With a spear it says "Fish here"; without one what a spear wants. E: you walk to the water's edge, the question (or the ring) comes up, one fish comes to the point, and the thrust is WEAPONS' own (`wield.js`,
lent by `weapons.js` `lend`). The splash and the fish on the point are the frame the spear is longest (`W.on('reach')`); from that frame it is out of the water and yours, also if the page is shut then.

- `fish.js` the part; `shoal.js` where one stands (`bankAt`) and how they swim (`makeShoal`), `fishsum.js` the questions, `fishpics.js` their pictures in the Help: all but the first need no page. `drops.js` the drops of a small splash; the rings are the water's own (`stirUp`)
- While it lasts the view goes a little round to one side and higher (`SEEN`), so that your own back does not hide the catch, and back again after it
- Every number is in `rules_fish.js`, stand-ins; a fish weighs 2.5 lb and feeds 25 (`rules_things.js`): ten for a pound, as the questions say
- On Friendly the spear is called a fishing spear, and fish are all it is for: `weapons.js` aims nothing there
- The dial `fishSeen` (`quality.js`): three, four or six are seen
- For trying: `?give=spear:1`, `?fishkind=count|come|go|feeds|want|weigh|pounds|rate|reach` a question of that kind. `__game.systems.of.fish` in the console: `bank`, `left`, `shoal`, `job`
## The robot miner

The game's maker's robot, set to a place where ore is dug (`miner.js`). From the plan it goes to the rock by itself; or, with all it takes on you, at the seam: "Set up the robot miner". It is a building like
any other (a row in `rules_things.js`, 2 of the base's power), but it lives: spot after spot on the seam, a rest, a look at you, a shuffle of its feet, never in the same order.

- **One piece a minute** while it has power, into the box beside it, 60 at the most (`rules_miner.js`); then it waits. It takes them out of the island's own seam (`isle.dig`), so the groove grows, and once that has
  gone on by half a metre it steps after it and brings its box along (`minerwork.js`: plain sums, `tests/miner.test.mjs`). It digs on while you are elsewhere on the island; its picture stops 70 m off
- **The box**: one question for a box (`minersum.js`), then all you can carry goes up; one of yours standing within 9 m takes what you can't in its pack
- **Its body** is `minerbody.js`: one mesh with 17 moving parts (`_PART` in `assets/built/miner.glb`, a light copy, every triangle as he made it), the arm and the legs worked out from where the drill and the
  feet are to be, so any place on the seam and any slope will do. The mud on its legs is the material's, thick below, splashes above
- **Power**: built, it begins by itself as soon as there is power for it, as the lab's board is far from here; after that it is as somebody switched it, at the board or at it ("Switch it on")
- Where it stands you don't dig yourself (`ore.js` asks `G.of.miner?.at(id)`). In the console `__game.systems.of.miner`: `all()`, `at(siteId)`, `take(b, site)`; `b.data.t = 59` and the next piece is a second away

## The garden

Berry bushes and fruit trees you plant (`farm.js`); what grows is the island's own plant from then on (`labs/dino/README.md`, "What somebody planted").

- **From above** they are placed as light like any building; near one that is there the next goes to its place in the row by itself. On foot, "Plant the bushes": one question for all that stand together
  (`farmsum.js`), and you go from light to light, kneel and press the berries in. **With no plan**: with 10 berries on you, standing still on open ground by the base, "Plant a bush"; at one that grows, "Plant one beside it"
- A bush bears after an hour of play and every half hour then, twice what a wild one gives; a tree is grown in two hours and bears figs on its trunk. How long still is on its sign. Numbers: `rules_farm.js`, `labs/dino/gather.js` `DAYS`
- **The trough** (`trough.js`): "Fill it" pours in all it holds (60) from your pack or a crate; your own plant eaters come to it when they are hungry, and so do wild ones no fence keeps out.
  No berry is lost: poured in it is in it on that very step, taken away it gives back what lies in it (`tests/trough.test.mjs`)
- **Taking away**: the plan's "Take away" takes a plant too. No axe is put to a tree you planted
- For trying: `?planted=bush:4:21:0.5,tree:9:24:3` stands there, planted so many of the island's days ago (right of the lab's middle, out from it, age); `isle.planted.age(id, days)` in the console

## Animals that trust you

A plant eater is fed from your hand till it trusts you; then it is yours for good. The rules are the simulation's and the island's (`labs/dino/README.md`, "Taming"); every number of the game's own
part is in `rules_tame.js`, most of them stand-ins. It is one of the systems (`systems.js`, `G.of.tame`); `S` below is `tame.js`'s own handle, given to the others.

- `tame.js` feeding: the sign ("Offer berries", at any side of the animal), the walk round it to its head by yourself (`offer.js` `standAt`, `wayRound`: a step before its mouth, never through the animal), the hand, the word when it does not come (`rules_tame.js` `comes`: 4.5 seconds in which it gets no nearer, tried twice), the question for each handful (`labs/dino/feedsum.js`, by `gather.ask`; never the same kind twice
  running), five hearts that fill as it trusts you (`hearts.js`), the moment it is yours, its name; "Come" and "Stay" at the one you stand by, with up to two more signs under it (keys F and G: `S.seconds`); the small sign over
  each; one left far behind catches up while nobody sees (never into or out of a yard you are not in)
- `tamepage.js` "Animals" in the pack's row of tabs: each as a wire figure of its own model, its numbers, what it is told (`S.acts`), a new name
- `tread.js` when an animal's feet come down, from the clip it is drawn in, at any speed: the one you ride and a baby at your heels are heard by it. Plain sums with tests
- `mount.js` the saddles and riding. `steps()` is where it goes, plain sums with tests: its own walk, so many times your own run by its kind (`BEASTS` in `rules_tame.js`, which also says what each carries), never where it could not walk, stopped by trunks, walls and fences, and finding its own way round them (`RIDE.looks`). You
  sit on the saddle as its body is posed for that very picture. The view (`RIDE.back`, `lift`, `tilt`) stands higher than behind you on foot, so that over its hips you see yourself from the waist up; it stays at its side
  while you climb, and comes round behind as you sit down. On a tall one it stands as high as your own head (the last of `lift`). A long-neck's saddle stands on an arch that is not in the middle of its model
  (`SADDLES` `arch`): the arch goes over the backbone, by its width over the back (`girth`), and `SEATS` says where along the back all four of its feet are on the skin
- `getup.js` getting on and off, plain arithmetic: to its side by the saddle, hands on it, a foot up, the leg over behind; a tall one by a rope ladder let down for it. `planUp()`, `poseUp()`, `ladderOf()`; `tests/getup.test.mjs`.
- `beastpack.js` what it carries: the crates' own board (`crates.js` `S.crate.guest(c)`) with its pack in it, and packs or logs on its back (`LOAD.looks`: at its sides, or one big one on top)

A baby that hatched with you is walked by `babies.js` (next part), and is one of these from the day it has grown.

`?tame=horned,duckbill` in the address: the nearest grown one of each kind is yours from the start, beside you. `__game.systems.of.tame` in the console.

### Meat eaters

**A wild one is never won** (decided by the game's maker, 2026-12-28): a hunter of yours is one that hatched from an egg with you, on every setting. What it does is the island's (`labs/ecosystem-rt/hunters.js`, its numbers in `hunterrules.js` `MEAT`), what you do is `hunter.js`, its numbers `rules_tame.js` `HUNTER`.

- **Sleeping darts** (Adventure and Scary; `weapons.js`; so many by its weight, `labs/dino/darts.js`) make a wild one slower, till with the last it lies down by itself (out of the water first) and sleeps two minutes. That is all they do: the sign at it says "It is asleep". On Friendly no dart does anything.
- **Its food lies on the ground**, never in your hand: a baby's is tossed to it (`babies.js`, next part), a grown one's put down before it, and it comes and eats.
- `MEAT.wildWon` true is the way it was: meat laid by a sleeper's nose, or held out on Friendly, till it is yours. All of that still stands, with its tests.
- **Yours** it has a name, a card, food and water like the others, eats of the meat in the trough (`trough.js`: up to twelve pieces, beside the berries), and hunts nobody of yours. By night it goes to meet what comes to
  the wall, as near as the wall lets it, and roars, and they run. The big ones carry the maker's saddle (`SEATS`); a raptor is too light to be ridden (`RIDE.least`), and a Spinosaurus has its sail where you would sit.
- A hunter out of an egg that hatched with you (raptor, Carnotaurus, T. rex, Spinosaurus) is one of these from the start.
- `labs/dino/meatsum.js` the sums: what it has eaten, how many meals still, how many pieces lie there. With the math off none.
- What a big sleeper lets you hear (`hunter.js` `sleepers()`): its weight as it lies down, and each breath, asked of its own clips.

`__game.isle.drowse(id, n, { from: { x, z } })` puts `n` darts in; with 0 it only tells: `{ need, has, asleep }`, or null for one no dart is for. `__game.isle.tame.own(id)` makes any animal yours.

## Eggs, the incubator and babies

One of the systems (`eggs.js`, `G.of.eggs`), over the island's nests (`labs/dino/README.md`, "Nests and eggs"). Every number is in `rules_eggs.js`, most of them stand-ins; the kinds are `labs/dino/eggkinds.js`.

- `eggs.js` what is here and its sign ("Take an egg"), the walk to it, the egg in both arms (you walk slowly and carry nothing else; it cools, "Keep it warm", and is never spoilt), the questions, and what is saved. What a hatching has come to is written down (`born`) the moment the island has made the baby, long
  before you have seen all of it; whoever hatched with you is made again if it is ever missing (`kept`)
- `hatchery.js` what is written down (the log, whose babies are whose), plain sums with tests: once however often it is told, and whoever is missing is hatched again
- `incubator.js` the building (`BUILDINGS.incubator`), its lamps, the egg in its bowl, its page of light: warmer or cooler, a girl or a boy, chosen once; `eggtime.js` how an egg cools, is warmed and gets on: its days go by while there is power, and without it it waits.
  A dial on the page says how damp the air by the egg is, in percent (`INCUBATOR.damp`), and what its kind likes (`DAMP`, stand-ins): wrong, the egg only takes longer (`paceOf`). An egg of a save from before the dial
  has no `damp` and lies as damp as it likes
- `hatch.js` the hatching, `rules_hatch.js` its times in seconds, `hatchview.js` where it is seen from, `shell.js` and `shellcut.js` the shell in pieces, `coat.js` the wet coat (and a baby's own colour, `BABY.coats`). The body is the island's own from its first moment
- `curl.js` **the baby curled up in a ball**: how the bones of each baby model lie (`CURL`), laid over whatever clip it plays (`laid` of `isle.tame.lead`). It lies so in the shell, lifts its head, and opens out to stand only in your hands. A new baby model needs a row there
- `egglies.js` how an egg rests: turned and let down onto the bowl's own shape till it touches, so none floats. A baby's size as it hatches is its egg's (`born`), measured on its own body (`babies.js` `measured`)
- `babies.js` a baby at your heels, fed berries from your low hand, or, one that hunts, tossed meat or fish (`toss.js`: the swing, where it lands, how it is eaten); stroked; `heel.js` where it goes: plain sums with tests (never through anybody's legs, off for a look and back at a run). `lift.js` both hands to something low, for all of these
- `eggsum.js` the sums, `eggpics.js` the pictures for how much warmer and how much damper; while the dial is wrong the question is about it, and answering sets it; at most one question an act, none that changes how much there is, and with the math off none
- **The hunters' eggs** (`labs/dino/eggkinds.js` `meat`): raptor, Carnotaurus, T. rex, Spinosaurus, each nest farther off than the one before. Two parents keep about each of them
- **Stealing one** (`nestraid.js`, numbers `rules_nests.js`; what the parents do: `labs/ecosystem-rt/parents.js`, their numbers `parentrules.js`). They take turns going off, and now and then both are away. They see, hear and smell you, look, call, and come; with an egg in your arms they follow you so far and no farther.
  A hunter's blow and the egg falls, breaks and is gone (a plant eater's shove leaves it with you). Your partner waits where the parents do not call yet, and is told by `gather.more`'s `mate`. Meat on a drying rack out there draws them off: a rack may stand anywhere the ground lets it. Sleeping darts work on them. Friendly: they stand and watch.
  Scary: both come, sooner, and the night after you took one a parent is at your fence for it (`danger.js` `nights()`, kind `parent`), instead of whatever else that night had. The egg page says how, for a kind you have not hatched (`logpage.js` `howTo`).
- To look at it: `?at=out&quick&nests=1&scare=adventure&math=0`; `__game.isle.nests.two('nest-raptor')` is where its two are and how sure of you, `isle.minds.on` tells of `watch`, `warn`, `comes`, `strike` (with `nest`).
- `logpage.js` "Eggs" in the pack's row of tabs: every kind that can be hatched, dark till one has. `lightpage.js` is a page of light for anybody: frame, tabs, buttons, figures

`?egg=horned:0.9` an egg so far on in the first incubator that is empty (with none, in your arms; 1: it hatches as you come up to it), `?baby=horned:0.2` one so far grown at your heels, `?nests=1` the kept nests from the first day. `&built=incubator:6:22&power=5` puts one up.
`__game.systems.of.eggs` in the console.
## The nights, and being hurt

`danger.js`, by how frightening it was asked to be on the slides (`scare.js`). Every number is a stand-in in `rules_danger.js`. What the animals do about people is the island's (`labs/dino/README.md`, "Animals that mind you").

- **Friendly**: nothing hunts, nothing comes, no animal ever takes a point of health (`labs/ecosystem-rt/tests/people.test.mjs`: thirty days of walking up to everything, at three landing places).
- **Adventure**: raptors come to the fence about every second night, thrown anew each night, and always the first (`nights.js` `chance`). **What smells of meat brings them more often** (`rules_danger.js` `nights.smell`: a third of the nights with nothing about, three quarters with a full drying rack; food inside a closed wall counts half; the evening's smell is written down at seven, so nothing taken down later undoes it). For the first three days, until a ring of fence is finished, they only stand off and call (`nights.grace`, `nights.js` `comesIn`; so does all that comes on Scary, but for a parent after its egg; days of Friendly do not count). After that they come in where there is no fence, or a hole in it, and attack; only inside the lab itself does nothing get at you. With the lab between you and them they go round it (`people.js` `roundLab`). They stop at the edge of the trees, go round, try it one at
  a time. A closed ring keeps them out while it is whole ("The wall wears", below); a gap or an open gate does not. Food they can get at they go to first, eat, and go home. Before dawn they go.
- **Scary, as a new game's door opens for the first time** (`taken.js` when, where, which way it goes, how he swings: plain numbers; `takenview.js` what is seen of it): a Tyrannosaurus stands before the door with the head
  researcher hung up in its front teeth by the back of his coat. It rumbles, its head comes round, it looks at you, and it strides off into the trees with him. You see it through your own eyes as the door
  opens, and from behind you again a few steps on; the small map, the signs and the quiet words (the keys, "Saved") wait till it has gone (`K.quiet`). Walk toward it and it goes sooner. It is the page's own, not the
  simulation's, so it can hurt nobody, but it is as solid as they are (`ways.also`); it walks on, however far, till it is out of sight, and is let go only then. The island made Friendly in the middle of it: gone at once, behind a blink. Once, and never from a save. The animals about the door have run off as you land and come back by themselves. `?at=out&scare=scary&boss=1` shows it.
- **Scary, more hunters** (`rules_danger.js` `nights.scary`, `mindrules.js` `hunts`, `hungry`): packs on most nights without a storm, one more in each; raptors with the big one in half the storms; by day, from the second day on, raptors or
  middle-sized hunters about the base for two or three hours on most days (`nights.js` `visitOf`), and more of those you meet anywhere are after you. It holds from the moment the menu is set to it, and ends as soon.
- **Scary**: that, and in a thunderstorm the big one (`bigone.js`): its steps are felt before it is seen, it goes round, leans on the wall (wood gives after `lean.wood` times, stone holds), and puts its head in where the ball cut the
  building open. It is not always the same one; its name is the one it has in the island's stories. Once a piece of the wall is broken it comes in by that hole if there is something to see, and goes out by it: one piece a visit, two at the most.
- **Right beside one** (`mindrules.js` `stalk.beside`, `close`): it turns to you, calls, and springs a few seconds later. What is on its way home goes home, and does not keep you from the cot.
  building open. It is not always the same one; its name is the one it has in the island's stories.
- **At the wall** (`clawed.js`; what is drawn: `labs/dino/minding.js`, `fencework.js` `strike`): each time claws strike, the logs there shake, each by itself, and splinters fly on both sides, with the sound on the same frame; in
  a leap it catches the top and looks over at whoever is inside; a big one's weight bends the logs, and a piece that gives goes over inwards. Your partner looks there, and the screen says where: "Something is at the gate, behind you".
  Numbers: `rules_danger.js` `clawed`. What a blow takes off the piece: `wear`, "The wall wears". For a wall struck by anything else: `isle.fence.struck(id, { from: [x, z], k })`.
- **They look for the way in** (`people.js` `scouts`, `mindrules.js` `MIND.scout`): one stays out front, where you see it; the others go round by the sides and push at the fence every few steps, which creaks there. None knows of a gap
  until one has found it: it calls (always the same call, and the words say where), puts its head in and out a few times, and only then goes in, the others after it. Somebody who stands inside and faces it there turns it round every time; after three times it goes home.
- **Which ones come, and what for** (`packplan.js`, the same for the same game and day; `pack.js`; numbers: `rules_danger.js` `pack2`): the same ones come again, and look first where one found a way in last time; after you hurt one they come from another side and do not call as they arrive.
  Some nights it is one alone that walks along outside with you (`MIND.follow`): its steps go with yours, and one more after you stop. It tries nothing.
- **The work gloves** (`pack.js`, `glove.js`): your partner's two gloves sit on two posts of the finished fence nearest the workbench, or lie beside it. On some nights a raptor takes one and trots off. Run after it and it drops it: one press and it is back with the other. Else it wears it from then on,
  on a front claw, and the partner knows it again, once (words only). It may come for the other. In the save: `danger.pack`.
- **Frogs** (`frogs.js`, `G.of.frogs`) croak round the lab by night, and are quiet where something that hunts stands, or you do.
- **A blow** (`knock.js`) takes health, pushes you back, and darkens the edges a moment. Under a third of it the edges stay a little dark and you go slower. At none of it you go down, the picture closes, and you wake on the cot
  (`cot.js`), some hours later, with half of it. What was raw lies in your pack where you fell (`leftpack.js`), marked on the map and by a thin light, for as long as it takes. Your partner, hurt, goes down on one knee (`hurtpose.js`) and says so, aloud and on the marker over them, till you help them up; the leaves make way for them as for a thing put down.
- **Hunting** (`hunted.js`; Adventure and Scary): a small animal brought down is food, one press beside it, more of it the heavier it was (`meat`). What does not fit lies there still. A big one is left to the island.
- **Mending** goes by itself while you have eaten and drunk; the cot, by night, passes the hours till morning, if nothing is at the door.

| | |
| --- | --- |
| `G.of.danger.night` | what tonight brings, known by day already: `{ kind: 'quiet' \| 'raptors' \| 'storm', from, to, n, day, on, soon, over, name }`, hours from the evening's own midnight |
| `G.of.danger.here()`, `safe(p)` | the hunters at the base just now; is that place one where nothing comes |
| `G.of.danger.hurt(n, { from, push, who })`, `heal(n)` | so much health taken, with a shove; given |
| `G.of.danger.on(fn)` | `'night'`, `'comes'`, `'hit'`, `'missed'`, `'fell'`, `'woke'`, `'pack'`, `'wall'`, `'goes'` |

The planning view (P) is not to be had while you are down (`holds`). How many come to the fence at once is a dial (`quality.js` `nightPack`: two, three or four).

For trying: `?scare=adventure&hour=20&night=raptors` (`storm`, `quiet`), `&nseed=5` the same nights each time.

## What you carry: the calls

`__game.carry` in the console, `carry` in `main.js` (`makeCarry`). Things are the Hologram UI Lab's, by its names (`labs/holo-ui/logic.js`
`ITEMS`): wood, stone, fibre, berries, spear, axe, ironaxe, skin, hide, rope, ore.

**Something picked up**, wherever it comes from. It goes to the bar as light, its weight counts in, "+4 wood" as it ends. Only what fits
goes; the bar says "Full" for the rest, which is the caller's to leave lying. What is still in the air is counted, so two takes close
together are never promised the same room. It takes 0.7 to 4.5 s; a second take waits for the first.

```js
// a felled trunk, end to end (the light runs along it, b last)
const { took, left } = carry.take('wood', 4, { along: [butt, tip] }, { onRun: (u) => trunk.eatenTo(u) });
// the pieces of a rock: each light lifts from its own place, in turn; hide that piece as it does
carry.take('stone', 3, pieces.map((p) => p.at), { onLift: (k) => pieces[k].hide() });
// a bush: many small round lights
carry.take('berries', 24, [{ x, y, z }], { spread: [1, 0.6, 1], done: () => bush.bare() });
```

A place is `{ x, y, z }` or `[x, y, z]`, in the world. `spread` is how wide each place is (metres), `secs` how long it lasts,
`onRun(u)` how far through it is (0 to 1), `onLift(k, n)` the k-th of its n lights has just left (n is at most 12, for berries 60: with
more things than that, one light is several), `done()` all of it is in.

- `carry.fits(id, n)` how many of n would go in, for a sign that says so before
- `carry.fresh()` the fresh water within reach, `{ x, z, level }`, or null: put a "Drink" sign there; `carry.drink()` drinks (as much as fits;
  gives how much that was). Both ask `carry.waterAt(x, z, reach)`, which `main.js` sets to the island's `isle.waterAt` when it has one
- `carry.hold('axe')`, `carry.hand`, `carry.grip` (the lab's `Grip`: `chop()` is the two-handed swing; it is stepped here already)
- `carry.numbers = false` while a question is up, so that 1 to 4 are its answers and not your tools; `true` again after. `carry.hush = true` while
  something else stands in the middle of the picture: the line on how to open the pack waits
- `carry.vital` `{ health, drink, food }`, `carry.inv` the store, `carry.open` the inventory is up (hide other signs), `carry.word(text)` a small
  word of light in the corner

## The save

By itself: 2 s after something changes, now and then as you walk, and as the page is left; from the moment you are out of the opening. An island for
each player, side by side in this browser, under the key `mathozoic.players` (`shared/players.js`). Opened again you are where you were, at that hour, with your
partner beside you. `?new` begins a new game beside the others, with math of its own; no address ever empties the list or writes over an island. Two may have the same name
(each has an id). A list that can't be read is put by under `mathozoic.players.broken` and a new game begins; one island in it that can't be read stays in the list as it
is and the others open. `save.js` `openSave({ rules, fresh, you, id })` has `games`, `full`, `giveUp(id)`; `tests/players.test.mjs` has one, two, six and seven of them, damaged ones, old ones, and a browser that
keeps nothing.

The player's own fields: `levels`, `skill`, `start` are **the math's**, kept and never read here
(`mathwood-valley/src/math/gathering.js` fills and uses them: take the player from `SAVE.player`, change it, and call `saver.touch()`).
`player.island` is this game's: `{ v, inv, hand, vital, at, place, day, hour, math, door, lying, world }`, each said in `save.js`.
**`world` is the island's own**: `isle.saved()` is asked for it at each save, if there is such a call, and it is handed back as it was with
`makeIsland({ saved })`.

## The settings

From the cog in the upper right of the screen (`menubutton.js`), the gear on what you carry, and by Escape when nothing else is open: `setpage.js`, one system (the last line in `systems.js`), a page of light like the pack's. Every line is one press and
done at once. `settings.js` keeps what belongs to this browser, under `mathozoic.settings`: how loud (`G.own.loud`: `sounds.js` and the island's calls go by it), how quickly the view turns and whether
up and down are turned over (`own.turned(look)`, `main.js`), whether the tools stay on the screen (`toolbar.js`: small at the lower edge, the numbers beside them, never where a sign hangs; off to begin with).
**Picture** is the governor's (`G.governor.pin`). **How risky it is** belongs to the island: `G.risky('friendly')` changes it from that moment on, so **ask `G.scare()` each time and never keep it**: made Friendly
in the middle of a night, it is day in five seconds (`scare.js` `makeLight`) and a storm is gone in about as many (`weather.js`). **To the start** saves first; if the browser keeps nothing it stays and says so.
`__game.systems.of.settings` in the console: `show(true)`, `page`, `bar`. Its lines are laid out in `setplaces.js`, held apart by `tests/settings.test.mjs`. No switch for the math questions: `?math=0`, as the game's maker wants it.

**What the keys do** is a list any part of the game adds to (`keys.js`; every system has it as `G.keys`): `const off = G.keys.add('Right button', 'aim', { when: () => ['adventure', 'scary'].includes(G.scare()) })` puts a line in before
the last one, `off()` takes it out; `thumb: true` is a line of the thumbs' list, `after: 'E'` says where. `when` is asked each time. The number keys' line goes by how long `carry.A.row()` is. Sixteen lines fit, wide, upright and by thumb.

## What is sent home, and "Tell us"

As Pi Nebula and Mathwood Valley do it, with their own pieces: `tellus.js`, one system (the first line in `systems.js`, so that every answer is heard), imports Mathwood's feedback module, note box, share switch, words and
report of a question, and copies none. Ask for them as it does, without a number: `feedback.js?v=1` would be a second module that nobody listens to.

- **Sent by a press**: a note from "Tell us" (the second tab of the settings page: `setpage.js` shows it, `tellus.js` paints it) with where you are and the levels; the question on the card with "Is this question confusing?" at the
  foot of its Help (`K.tell` in `labs/holo-ui/ask.js`), with a note or without.
- **Sent while the switch "Share play data" is on** (it starts as in the other games): the session, each answer (kind of math, its point, right or not, how long), a level change, the first of each thing made, built, tamed and hatched
  and the message home (`first`: which thing, which day), the frame rate once a minute.
- **Never sent**: a name. Questions can have one in them (an animal's, your partner's): `nameless` takes it out. A new thing that is sent must not carry one either.
- **A rig's browser sends nothing** unless the address has `?fbsend`; then stop it before it leaves (`rigs/night/tellus/kit.cjs`). `?maker` makes it "Maker's note" on that device.

Every post says `game: 'mathozoic-island'` and the build (`shared/gametag.js` reads the number of `src/start.js`). A box to write in on a page of light: `notebox.js`.

**Every question counts, once.** All cards go through `gather.ask`, and `counted.js` stands in front of it: the first pick of each question goes into the shared levels under its kind of math. It reads the kind from the sums in the
question's Help; what those do not say is in its table `OWN`, or the question brings `q.math = [kind, point]`. Mathwood's own gathering questions record themselves. `node tests/allasked.mjs` prints every question the game can ask and
what it counts as; `tests/counted.test.mjs` fails on one that counts as nothing.

**One step for the whole game** (`step.js`, `G.grade()`): how far the child is, moved by the first answer to every question, whatever it was about. It is a ladder of Mathwood's own levels, a school year a rung: to begin with a
rung up for each right answer; a miss has the rung asked once more, and missed again it stays at the last one answered right; from then on a point up for a right answer and four down for a miss. A tree, a boulder, a bush and ore
have ladders of their own (`gathering.js`); each begins from this step. `tests/step.test.mjs` plays whole evenings with it.

## Planning and building a fence

P, or the Plan tab on what you carry, once the door has been pushed open. Everything stands still (`isle.pause`; hunger, thirst, the hour, growth, animals), the view goes up over the
base, and a fence is drawn there: a click a post, the first post again closes the ring, a side may end at the lab's wall or at another fence. P, Esc or Done and the view comes down to the
very place it left. None of it is asked for till you are out of the door (`main.js` `planning`, one block), and none of it is among the first picture's files.

- **A plan is a drawing, not a lamp.** On foot it is thin lines and a breath of a fill (`labs/holo-ui/plan.js` `WALK`), by night a third of that, and nothing within a step or two of the eye. A piece broken out of a wall that stood leaves
  a hole: its light comes when you are near it, or planning (`plans.js` `gone`).
- `names.js` where the names lie from above: outside the yard you build in, with a thin line to their place; with a building in the hand there are none. Why it does not fit stands at the foot of the screen (`placing.js`)
- `base.js` planning: opening and shutting, the pointer, what the panel says (the panel, the lines of light and the snapping are the Hologram UI Lab's, `labs/holo-ui/plan.js`, handed a "book"), taking down
- `above.js` the view from above, how the jungle makes way for it (`RULES.plan.look`), the marks left in light for each trunk, the blue grid on the real ground
- `plans.js` the plan itself: runs of posts, what they take, what can stand, the gate every ring has, what a load builds, and all of it as plain data for the save (`plan` in it). `TIERS` there is what a fence
  can be made of (a wall of pointed logs, one of big stones; the costs are `rules_things.js` `FENCES`): a tier more is a line there, a look in `labs/dino/fence.js` `LOOKS` and `fencework.js`, and one in
  `labs/holo-ui/plan.js` `LOOK_OF`. What stands can be made of the next one where it stands (`P.better`). `pens.js`: what a set of fences shuts in, and the way through them
- `build.js` on foot: the sign (Build, Hold to build, "You need 46 more logs to finish it", "A tree is in the way", Open, Shut), the card or the ring, the logs over to the line, one piece after another. It is one of `gather.more`:
  whoever else has something to use in the world hands gather.js the same six calls. `through.js`: your partner through a gate by themselves. `gates.js`: a gate never shuts through anybody, it waits
- **The backpack in the corner** (`packbutton.js`): what you carry, as light, with its key in a small box; the page's own button `#bag` lies over it, unseen, and takes the press. On every screen, hidden from above and over the map.
- **The planning panel** (`base.js`): three pages. Fence: what it is built from, and what you draw with. Build: `placing.js`, its sections `way.js` SECTIONS: each a bar, the open one's things under it, two beside each other. What wants the workbench is not there before it stands; the six of `rules_things.js` MADE are made at the fabricator (`RECIPES`), carried like anything, and are on the page only while one is ready to be placed. More: what is neither (`book.tools`: the rope bridge, the electric wire), each a card with its name and what it is for, or why not yet. **A wall that stands, clicked**, has a little page beside it (`openMenu`): a new fence from there, make it stone or iron, take it down. Whatever takes away something BUILT asks first: `G.base.sure({ title, lines, yes }, then)`. A right click ends the line being drawn.
- `fencesum.js` the fence's question, by how far the child has got (`RULES.plan.ladder`): always about what is still to be built and with what you carry ("You have 8 logs. Each section takes 3 logs. How many sections can you build?"), counted in sections, none asked twice; `fencepics.js` its two pictures. The step at the trees is only read; nothing is recorded in the shared levels

A gate is two pieces wide (a Triceratops walks through); a ring gets one where the ground is free on both sides, and says so in the plan where there is no such place. An old save's gates of one piece stay.
Nobody sees over a wall of logs, and so neither does the view behind you: `behind.js` `pastFence` keeps it on your side, and lifts it over your head when your back is to the wall.

The fence in the world is the island's own (`isle.fence`, `labs/dino/README.md`). What it costs: `fenceFine`, `fenceFull` and `planMarks` in `quality.js`.

A log and a big stone have sounds of their own as they land (`'log set'`, `'stone laid'`; the post's until those are there). Its nine sounds are the Sound Lab's (`sounds.js`, the two lines under "planning and building a fence"): the plan opening and shutting, a post marked, the ring closing (all round you), a post set, a rail laid,
a piece taken down, the gate opening and shutting (from where it happens). A gate turned round in the middle of its swing still knocks at the first swing's moment: not mended.

## The base: buildings, crates, stations

P, then the Build tab. What can be built stands there in light with what it takes; one picked hangs from the pointer on the real ground, green where it fits, the reason in words where not; R a quarter turn; a click
puts it down as light. On foot at the light, E: one question about what it takes (or the ring), the things go over, in as many loads as it needs, and it rises out of the light. Nothing is levelled: it stands on
sills, posts or stones that reach down to the slope (`labs/dino/built.js` `isle.build`: where it can stand, what it stops, the plants kept out).

- `stations.js` the system: what stands or is planned, its life, the stores, the light that carries things; `placing.js` the Build page (`base.js` `hang`), `spot.js` its words, its grid and its shape on a screen (`pageOf`: never shrunk; where not all kinds fit it has leaves); `kinds.js` the models, `glow.js` a
  thing as light, footprints, the rising; `rules_stations.js` every number nobody has decided
- `way.js` which building comes when (`WAY`: a new kind needs its place in it), and which are bright on the Build page: what is made of things this island has already given you (`S.got()`), or of what can
  be made of them; the others stand behind, dim, and say what they wait for
- `stores.js` `S.stores.have(id, at)`, `.take({ id: n }, at)`, `.put(id, n, at)`: yours first, then the crates that count at `at` (inside the same fence; with none, within 25 m). `S.spend(of, at)` takes and shows it. What is made by hand (C) draws on the same crates, your own first: `makeNear`, put on the pack as `inv.near`
- `crates.js` 200 lb each; E opens one, E again puts all in, Esc or its x shuts it. `cratepage.js` its page, before your eyes and as large as the pack's (an animal's pack too). `station.js` the page every station shares (beside you; on a phone on its side before your eyes, `spot.js` `stationOf`), `batch.js` its sums, `stationsum.js` the questions; `works.js` the bench, the smelter, the still, the lab's fabricator

### P, and what is open just then

P (or the pack's Plan) asks every part to step aside before the view rises: `aside()` on what a part's `make(G)` gives back shuts its page, puts its question away, lets go of the hands, at once; what was paid for is finished or
given back; it gives `true` if there was something open, which then has 0.3 s to fold. After it the part's `busy` has to be over: the view never rises under a page or a question, and what cannot be let go is waited for, 4 s at most, then
P is forgotten. `holds` is `true` while there must be no view from above at all (at home, on the way through, waking up). In the saddle the view rises at once (`lifted`): the animal stands still with the island.

A saved game's picture opens once what you built within 90 m stands there (`main.js` `standing`, `stations.js` `stands`; 1.5 s at most). It does not wait for the other parts: they come in the second after it.

### Adding a building

1. A row in `rules_things.js` `BUILDINGS`: `{ name, foot: [wide, deep], of: { id: n }, after, uses, does }`. A figure of light: `goodslook.js` `BUILDLOOK[id]` (all of the table have one). Its place in the order of the way: `way.js` `WAY`.
2. In your own system's `make(G)` (a line in `systems.js` after `stations`): `const S = G.of.stations; S.kind('crank', { tall: 1.2, model, at, step, sign, use })`. From then on it is in the Build page, placed, asked about, built,
   saved, taken down. Not in the page yet: `placed: false`.
3. `model(foot)` gives an Object3D: y 0 is the level it sits at, x across, z deep, **its front toward +z**; `foot.ground(x, z)` is how far the ground lies under that (0 or less): legs go down to it. `load()`, a promise, if a file must
   come first. A mesh with `userData.noLight` is left out of its light; a shared geometry has `geometry.userData.kept`. `round: true` for a drum; `seat: 'middle'` for a low thing that lies with the slope.
   Not on the ground: `seat(b)` gives `{ y, low }`; `allows: ['water']` what must not stop it; `snaps([x, z])` the good place near there, `{ x, z, turn }` (a wheel along a river).
4. `at(b, obj)` it stands (just built, or the game opened again): lamps, fires. `step(b, dt)` each frame. `gone(b)` it is taken down. `empty(b)` why it cannot be yet, in words, or what else comes back `{ id: n }`: what lies ready AND what was put in and is not finished (a station that works by itself: `holding(b.data)`, `src/batch.js`); it is asked once, then the building is gone. `can(foot)` why it cannot be placed there.
5. `sign(b, T)`: `T.text` (a second line after `\n`), `T.dull` when it cannot be used (then it only tells you something, and no key is drawn on it), `T.at`; give `false` for no sign. `use(b)`: E or a tap. Leave both out and it is only looked at. `reach` metres.
6. `b.data` is yours, plain and small: it is in the save (`S.saved()` when it changed). `b.to(x, y, z)` a place of its own in the world, `b.turn` quarter turns, `b.obj` the model.
7. It makes things: rows in `RECIPES` with `at: 'mine'`, then `makes: 'mine', by: 'hand'` (you put the blows in) or `by: 'time'`, `spot: [x, y, z]` where the thing is made, and `use: (b) => S.page.open(b)`. The page, the question, the stores are done. By hand: `stand: [x, z]` is where you stand; no tool goes further than the arm that holds it, and who has short arms leans in (`station.js` `lacks`, `rests`), so a `spot` too far back shows as short strokes, not as a hand beside its tool. A question of your own needs a kind at step 0 that fits any number (`stationsum.js` `tens`).
   The same thing may be made at two stations (a board: two from a log at the bench, three at the sawmill): each has its own row, and `recipe(id, at)` tells them apart. `src/sawmill.js` is the example of one that works by itself on power: what is seen is a sum of `b.data.t` alone (`millpose.js`), so it stands still without power and a save goes on in the middle of a cut.
8. Things over as light: `S.fly(S.spend(of, [b.x, b.z]), () => b.to(0, 1, 0), { done })`. What comes out: `S.give(id, n, [[x, y, z]], [b.x, b.z])`: up your beam, else a crate, else the ground.
9. Power: `S.whyOff(b)` says in a few words why not. `S.powered(b)`: has it what its `uses` asks for (the power board's say, `power.js`; without that system `?power=5` for trying). `makes` in the row counts by itself (power.js: "Power", below).
10. To look at it: `?at=out&quick&built=crank:4:21,crate:0:21:1` stands there from the start (right, out, quarter turns; `crank*` still light), `&give=wood:9`, `&math=0`. `S.all('crank')` are all that stand.

### The drying rack
`rack.js` (what a press does and its question: `racksum.js`; how it looks: `rackwork.js`; every number: `rules_rack.js`). Sticks and rope, by hand, no bench. Raw meat and fish go up, a piece cut into three strips, twelve strips to a rack; they dry in an hour and a half of the island, slept through or not, and are seen to: `b.data.on`, a place for each strip, null or `[which kind, the hours it has hung]`. A dried strip feeds 15 (a raw piece 25) and weighs a quarter of the piece.
While anything hangs there it smells (`isle.smell`, `labs/dino/README.md`): hungry meat eaters come for it by day and by night, and `isle.minds.on` `'eats'` takes the strips nearest to their mouths. `G.of.rack.all()` -> `[{ id, x, z, strips }]`.

## Power: what the base makes and uses
`src/power.js` is one budget for the whole base (`powersum.js`: whole numbers, 1 = 100 watts) and `powerboard.js` the board it is switched at, at the console under the control room's window. What uses power has it wherever it stands; what makes it far from the lab needs a cable.
- **The copper cable** (`cable.js`; where it lies: `cableway.js`, plain; its sums: `cablesum.js`; numbers: `rules_power.js` `cable`): whatever has `makes` and stands more than 15 m from the lab's wall gives nothing ("No cable yet") till a cable lies from it to the lab, one copper bar to ten metres of it. One press at it; it runs out along its way, and the power is there when it arrives. Paid and written down at once in `b.data.cable` `{ p: its way, n: bars, m: metres }`; the bars come back with the building. What stood in a saved game from before is joined for nothing (`n: 0`). `G.of.power.joined(b)`; a new kind that makes power gets it all by `cable.wired(spec)` and `cable.stands(kind, lead)` in `power.js`. With `?built=` they stand joined
- **Something that needs power** asks `G.of.power?.on(id)` each frame, or when it is about to do something. Its number is its row's `uses` in `rules_things.js` `BUILDINGS` (or `LAB`), never its own
- **A building with `uses`** is on the board by itself from the moment it stands, by its own id: ask `G.of.power?.on(b.id)`. The lab's own go by their names: `on('lamps')`, `on('fabricator')`, `on('message')`, `on('home')`, `on('fence')`, `on('radio')`
- **Something that is no building**: `G.of.power?.uses({ id, name, uses, look, at })`, and `uses(id, null)` when it is gone (`look`: the name of its figure in light; `at`: where its switch is heard)
- **To light up or go dark on the very frame**: `G.of.power?.listen((id, on, why) => {})`; why: `switch`, `short` (too little: the last one switched on goes first, one at a time), `back`
- **Another thing that makes power**: `G.of.power?.makes({ id, kind, name, makes, note })`, told again whenever that changes; `note` is what its row says while it makes nothing ("Dark: no sun")
- **A few whole sections of one thing** (the electric fence): one `uses` a section, each its own id, and they drop out one after another by themselves
- **Not joined yet, or the page is older**: the `?.` gives undefined, that is: no power. `left()`, `made()`, `used()`, `short(id)` are numbers; `want(id, true)` switches as the board does and is refused when it does not fit
- **What makes it**: `crank.js` (wound by hand, `winding.js`), `wheels.js` (in a river: where it can stand is `riverspot.js`), `panels.js` (while the sun is up). The numbers of their own are `rules_power.js`
- **Is it light?** is `sunOf(isle)` (`powersum.js`; `isle.sunHour`), never `isle.hour`: in a friendly game it is always day while the clock runs on
- **For trying**: `?power=5` puts a battery of 5 on the board; `__game.systems.of.power` is all of it

## The canoe

The way over water too deep to wade, for one who has no big animal yet: `src/canoe.js` (the act, a line in `systems.js`), `canoesum.js` (every sum of it, no three.js: `tests/canoe.test.mjs`), `canoelook.js` (what is seen), `rules_canoe.js` (its numbers). The model is
his own, 4.9 m long here (`assets/built/canoe.glb`); the paddles are made in code.

- **It is a building that moves**: `BUILDINGS.canoe`, placed in the plan at a marked bank (`finds`: its stern on the land, its bow in water deep enough, and on a piece of water worth it: no puddles, `wide`), built, saved and taken down as every other. While you are out in it
  its footprint is taken out (`isle.build`), and what is saved is the nearest bank it could lie at, with you beside it (`C.ashore`, asked by main's save): a page shut out on the lake opens there. `b.turn` may be any part of a quarter turn: nothing else in the table is.
- **The act** (`gather.more`: `before`, `mate`): `go` (you walk to beside the back bench) → `shove` (both hands on the rim, as far as `shove()` says) → `in` (`stepIn`: a leg, the other, sit) → `on` → `out` → `wait` (your partner too) → `haul` (pulled up). E at a bank gets out; `stepOut` says where.
- **It goes by its strokes**: `strokes(p, dt, want)` is one paddler's paddle (three a side, `outer` side in a turn), `force()` what the pulls do, `goes()` one step on the water (the bed, the banks, trees through `hits`, the river, the sea's edge). Two paddlers have a time of their own each.
- **Hands**: `paddleOf(p)` is the paddle's place from the middle of its bench; both people's hands are closed on it after everybody is drawn (`labs/holo-ui/grip.js` `reach`), your partner's by `mategrip.js` (the hand crank uses the same).
- **No lake in it**: `lid()` under the rim writes only depth, before the water is drawn. Any hull that floats can use it.
- `ways.deck` is wrapped: who sits in it stands on its floor, not on the lake's bed. Nothing in the water harms you (`danger.js` asks `C.on`, `C.aboard`), nobody works while aboard (`orders.js`).
- **The ground holds it softly** (`goes`): an end may ride up a bank, never its middle; wedged at both ends, each stroke that does not push further up works it a little looser (`strain`), so it cannot jam (the test tries). In a turn at a bank whoever paddles pushes off from it.
- **Your partner** waits on the bank till you sit, comes along the shallower side, never deeper than `mateDeep`, and stays ashore where there is no such way; out again where the front bench lies deep, you pull it up with them in it first.
- **Sounds** each on its frame: `wetted` (dips, lifts, knocks), `treads`, `grounds`, `hums`, `shove`. What the first stroke draws is made ready while you walk to it (`ready`).
- **A rope bridge that hangs too low stops it** (`under` in `rules_canoe.js`: lower over the water than the heads of who sits in it; `bridge.js` `low`, `bridgesum.js` `lowAt`): slowed as it comes near (`softly`), and once each trip a line says why. Where the boards hang higher it goes under. One that lies under a low bridge when you get in is let out either way (`makeLow`), and stopped again from then on.
- **Beside it the sign is "Get in"**, whichever way you look (`beside`, `reach.js`), and before the fish's (`byIt`, `fish.js`), but for the spear in your hand.
- **Aboard, your partner is the canoe's**: `foremost` puts it before every other part in `gather.more` while they are in it, so neither the lookout nor a fire calls them off the bench. `main.js` lets them come to their bench through your view (`roundus.js` `freeView` keeps them out of it everywhere else).
- **Nothing is dropped out there** (`keepsPack`): it would sink to where nobody can wade, so the pack keeps it and says so. A steep bank says to go along it (`noBank`).
- A partner left on the bank comes after you as ever, but is put down only on dry land (`follow.js` `leap`'s `dry`): your tracks run over the lake.
- The dial `canoeWake` (`quality.js`): the lines behind it; the rings of the paddles stay.
- To look at it: `?at=out&quick&give=wood:10,rope:2&built=bench:4:21`, or from the console `S.place('canoe', x, z, turn)` at one of `canoesum.js` `finds()`; `__game.systems.of.canoe.trip` is the trip you are on.

## What keeps the night off the base
**The wall wears.** DECIDED 2026-12-28: "the fence sections should have a health, so if they get attacked too much and not repaired then they can fail". Only blows count, never time or use. A piece of pointed logs or rails has 30, stone 120, iron 150 (`labs/dino/fence.js` `STRONG`); a bout of claws takes 3, claws on its top 1, a big one's lean 15, its ram 10 (`rules_danger.js` `wear`). It is seen: scratches, splinters, logs askew, stones out, bars bent; a piece at nothing falls in, and they come through. The gate wears like any other piece. What is hurt draws the next claws.
Measured, nobody ever mending (`rules_danger.js`; four sets of four bases, eight raptor nights each): the first piece fell on raptor night 2 to 7, most often the fifth or sixth, none to three pieces in eight nights; the most taken off one piece in a night was 24 of 30, so a whole piece never falls in one.
**Mending** (`mend.js`, `mendsum.js`): walk up to it; the sign says what it takes and how much is left, in numbers (a log for every 10 gone, a big stone for 40, an iron bar for 75; the gate: at either post). One press, one question, whole again. Your partner mends what is near you by day, out of the crates, unasked, and all of it when asked ("Mend the wall", `jobs.js`). `isle.fence.hurts()` is the list of what is hurt.
`defence.js` is one system (`G.of.defence`); its numbers are `rules_defence.js`, what each costs is `rules_things.js`. All of it works before anybody has power only as far as the fire goes.
- `campfire.js` stones, logs, a stick with food over it, where your partner sits; `lights.js` the floodlight and the sensor tower; `wire.js` the wire on a piece of fence that stands, its sum `wiresum.js`;
  `lookout.js` the platform and its ladder; `turret.js` the push of sound. `hisparts.js` the game maker's two models, their lamps' glow taken out of their own colours
- **A light at night** that falls on ground, plants, walls, people and rain, and stops at a wall: `G.of.defence?.lamps.put(id, { x, y, z, reach, power, colour, dir, half })`, `take(id)`, `q.k` its strength each frame
  (`labs/dino/lamps.js`). No light of three.js is added, so no program is made again; how many at once is the dial `lamps` (2, 4, 6), the ones nearest the eye
- `on(fn)`: `{ what: 'alarm', side, H }`, `{ what: 'spark', id, piece }`, `{ what: 'sonic', b, ids }`. `live(piece)`: has the wire there power. `high(P)`: how high over the ground somebody stands on the lookout, or 0
- **The torch** (`torch.js`; what it does second by second and its sums, plain, `torchsum.js`): one stick, two vines, by hand. It is held in the LEFT hand (`carry.left`, `people.inLeft`), so the right hand's tool stays where it is; its number
  key takes it out burning and puts it away. While both hands work (axe, pick, bow, making, a page) it stands in the ground beside you, and the axe waits for that (`grip.waits`); then it is taken up again, or comes to you once you have walked off. Another
  thing that needs the left hand: it asks `carry.grip.busy`, `moves.hold` and `gather.more[].arms`, `both()` there. Not indoors, riding, hurt or in deep water. Hunters keep 4.5 m off it half of the time. Your partner carries a second one by night. Its light is
  one of the `lamps`; a lamp that is carried has its shadows worked out again every 10 cm, at most some 16 times a second
- **A wild animal inside when the wall closes** walks along it, stops, looks out, calls, keeps off people, never starves (a plant eater gets hungry enough to take food from you, no further), and leaves by the first gate that is open and wide enough for it, or where a piece is down (the simulation's:
  `labs/ecosystem-rt/people.js`, SHUT IN). `shutin.js`: it is on the map while it is inside, and after 40 s your partner says so once ("check the map", with "A raptor is shut in" over them). A hunter that is hungry for somebody it can get at goes by its own rules first. A raptor of a pack that is walled in as its hole is mended counts too, once the pack is sent home.
  Whoever asks whether a hunter is about (cot, lookout, campfire, tower, turret, your partner at work, a baby at your heels, an animal that is tied) asks `free.js` (`free` for a list of `isle.hunters`, `calm(isle, id)` for one of `isle.near`'s animals): not one shut in, asleep of a dart, or yours
- Told to keep watch, your partner climbs the lookout if there is one (`jobs.js` asks `lookout.watch(dt)`); given another order up there they come down first (`orders.js` asks `lookout.down(dt)`)
- **A floor up in the air** for people to walk on: `ways.deck` (`stops.js`), `{ move(pos, dx, dz), at(P), over(x, z) }`; said again it is one more floor beside the others (the lookout, the rope bridges)
- The wire is `wire1`, `wire2` ... on the power board, ten pieces each: when there is too little the last goes dark first, and what was behind it is only wood again
- **Another tool on a fence that stands**, in the panel from above: push `{ id, word(), say(click), at(p), click(p), rows() }` on `G.base.book.tools` (as `wire.js` does)
- The floodlight, the tower and the turret built by hand start by themselves if there is power for them just then (`switchon.js`), and one that is dark says why (`S.whyOff(b)`: "Switch it on at the power board", "Needs 3 more power")
- To look at it: `?at=out&quick&built=fire:5:20.5,floodlight:-3:23.6,alarm:9:22,turret:-8:21,lookout:-6:22&power=12&hour=22&math=0&scare=scary`; `__game.systems.of.defence.wire.wire(ids)` puts wire on pieces of fence

## The radio desk and the way home

`home.js` is one system (a line in `systems.js`); every number is in `rules_home.js`, every word in `letters.js`, both stand-ins till the game's maker says.

- `homeplain.js` what is worked out without a page: how far the story has come (`stepOf`), what the desk's page offers (`contentOf`), the herd, the tallest tree, the slides at home. `homesum.js` its questions.
- `homepage.js` the page and the slides over the desk; `homelight.js` the crack, the flying words, the ball of light, what was sliced away drawn in light, the skin one walks through; `face.js` who speaks from home.
- `homejobs.js` the five things home asks for, out on the island; `homegifts.js` what comes back and stands by the lab; `homeroom.js` home itself.
- The lab runs small by `lab.crack(k)` (`labs/wormhole/lab.js`): its coils lit as far as `k`, never the flash. Home is the same lab, `lab.setAfter(false)`, and back again.
- For other systems: `G.of.home.S` (its save: `name` is the lab's own name, once it has one), `G.of.home.power.made()`. It asks softly for `G.of.power` (`made`, `on('radio')`, `want('message')`).
- To look at it: `?power=26` (what the base makes) with `?home=desk`, `sent` (a message sent yesterday), `job:2` (two answers sent), `free` (all five) or `open` (the way open).

## The weather

`weather.js` is one system (`G.of.weather`); when it rains is in `rules_weather.js`, by the game's own number and the day, so the same game has the same weather again. Friendly: a cloud now and then. Adventure: showers
now and then, and a rainy night once in a few. Scary: a thunderstorm nearly every night, gathering at dusk and over by dawn, and one by day about every second day, else those showers. How often, and the hours, are stand-ins.
- `storm(secs)` a thunderstorm now, for that long; `now`, `kind`, `wet`; `onBolt(fn)`; `lamp(name, { x, y, z, reach, colour } | null)` for a lamp the rain is seen falling in; `at(day, hour)` what is planned
- What is heard: rain, rain on the roof when you are under it, wind, and thunder as long after its flash as it is far off. The animals and the island's own air are quieter in the rain (`sounds.hush`)
- In the address: `?weather=clear|cloudy|rain|storm` holds it there, `?wseed=5` another game's weather. Saved: the game's number, the storm that was asked for, how wet things are

## In the address

`?you=woman` the woman is you, `?q=potato|normal|gaming` pins a tier, `?gov ?govlog ?perf ?auto` the governor's (`shared/GOVERNOR.md`),
`?place=0`, `1`, `2` ... asks for one landing place (`labs/dino/clearing.js` `LANDING`; without it a new game lands anywhere, and one opened by `?at=` or `?hold` at the first). For the rigs: `?hold` (no loop: `__game.step(dt)`, `__game.draw()`), `?worker=0` (the animals on the
page itself, for films), `?at=follow|window|dark|door|out` (nothing is saved, unless `?save=1` is there too), `?hour=`, `?quick` (no slides, and no talk).
`?look=B|C` the slides in another look; `?scare=friendly|adventure|scary`. `window.__start` in the console: `next()`, `back()`, `pick(k)`, `done`, `took` (when each step came, ms).
`?new` begins a new game beside the others. For trying: `?give=wood:4,berries:20` you have those besides; `?take=wood:4,stone:3,berries:24` those come up the beam from
the ground in front of you once you are out; `?food=20`, `?drink=30`; `?math=0` a ring to hold in place of the questions (kept in the save).
`?plan=-7:11,-8:24,8:24,7:11` a fence is planned already: posts in metres right of the lab's middle and out from it toward the door's side; `,c` at the end closes the ring, `;` begins another line. `?stones=fitted|slabs|blocks` how the stones of a stone wall lie. `?above=sunk|light|plain`
another way for the jungle to look from above.
`?built=bench:4:21,crate:0:21:1` stands by the lab from the start (`bench*`: still light), `?power=5` that much power is free.
`?planted=bush:4:21:0.5,tree:9:24:3` planted there so many of the island's days ago.
`?make=A|B|C` the first axe made on the screen, with your hands, out of the air; `?made=A|B|C` what it is made of (two stones for a sharp stone and then a handle; a stone and a stick; a stone, a stick and two
vines); `?lies=A|B|C` how a loose thing shows (its sign, a glint, its wire); `?pick=A|B` you bend down to it, or it goes up as you walk; `?tells=A|B|C` what a tree says while you have no axe
(what an axe still wants; "Needs an axe" and no more; that, with the axe in light over it). `?give=axe:1` starts you with one.

## After merging

    node mathozoic-island/tools/tags.mjs origin/main    # the version numbers; says if a lab's number has moved on from the one asked for here
    node --test mathozoic-island/tests/*.test.mjs

## The map

M, or a click (a tap) on the small round map, opens the large one; M, Esc, its X or a click beside it shuts it; I or Tab changes it for what you
carry. A drag turns it. You stand still while it is up, the island goes on. The small one is there from the moment you are out on the island, never
in the opening, and folds away while what you carry, a question's card or the large one is up.

- Both are the Hologram UI Lab's own (`labs/holo-ui/map.js`, its sums in `maplogic.js`), given this island: `src/map.js`. It stands on
  `carry.js`'s screen of light as `carry.map`
- **The land** is the island's own grid of heights, handed once to the graphics card (`mapland.js` `landSteps`, a little each frame behind the
  wait); the drawing reads it there. How finely is the dial `relief` (potato, normal, gaming)
- **Dark where you have not been** (`mapland.js` `makeBeen`): a number for each 20 m square of the land, all of it close round you, less and less out to `seen.round` metres, and further over what lies lower from
  high open ground (`seen.high`). The light runs out from you, and the land rises out of the flat with it; where nobody has been there is only the table's faint grid. It is in the save as `map`, a line of a few
  hundred letters. A save from before that opens with the land round the lab and round your fences known
- **The large one shows what you know**, with dark round it, so its squares and height lines are finer at first (`map.js` `CUTS`; its corner says what they are); the whole island once you have been all over it
- **What is marked** (`mapland.js` `marked`): trees dim, those you can fell now brighter, stumps dim, the lab as its ring, your partner a
  diamond (kept a little beside your arrow, or the two would lie on each other). Sea, rivers and lakes are flat blue. The lab, your fences, your partner and the animals you have tamed
  (`isle.tame.list()`) are on both maps wherever you are
- **Pointing at a mark** on the large one says its name and how far off it is; a press on it, the lab or your partner too, and the small one points the way with a line of light until you are there (a second press: no more)

**Marks for any part of the game** (each a small line drawing in light, `labs/holo-ui/map.js` `SIGNS`):

```js
carry.map.mark('ore 12', { x, z, kind: 'ore', name: 'Iron ore' });   // there from now on; the same id again moves or renames it. A new one plays 'place found', once
carry.map.mark('ore 12', { x, z, kind: 'ore', name: 'Iron ore', quiet: true });   // as a saved game is opened: the map keeps no marks, whose they are puts them back
carry.map.unmark('ore 12');      // it fades
carry.map.go('ore 12');          // the line of light toward it; go(null): none. 'lab' and 'partner' are marks too
```

Kinds: `ore`, `crate`, `nest`, `pack` (where yours lies), `tame`, `building`, `tower`, and `spot` for anything else.

**Dinosaurs are not on it**, until something in the game turns them on ("It seems like this could be an upgrade you can get"): `carry.map.animals = [{ x, z, r }, ...]` shows those within r metres of each such place (the sensor
tower, `rules_things.js` `alarm`, while it has power), `true` everyone near you, `false` none. What eats plants is a small ring, what eats meat a barbed point
- **What nobody has decided** is `rules.js` `map`: how far the small one sees, how much the large one shows, animals on it or not, which corner

`__game.carry.map` in the console: `show(true)`, `open`, `marks.list`, `land`, `M` (the lab's own handle: `M.drag(points)`).

## The ropes

`ropes.js` joins them (`G.of.ropes.lead`, `.bridge`); every number is in `rules_ropes.js`, all of them stand-ins; the plain arithmetic is in `ropesum.js` and `bridgesum.js` (tested), the drawing in `rope.js`.

- **The lead rope** (`lead.js`): beside a tame animal, with a rope in the pack, the third line of its signs is "Lead" (L). The loop goes round its neck, its other end into your left hand, and it walks where you walked, at your pace. Beside a trunk, a fence post or a lookout's leg: "Tie up". At the knot: "Untie", and you have the end again. Beside the led one: "Take the rope off", and the rope is back in the pack: it is never used up. Kept in the animal's own note: `rope: { how: 'lead' | 'tied', x, z, h, knot }`
- **Going behind you** is `makeLed` (`ropesum.js`): it goes along the way you went, round what stands there, no faster than you, and where it is `deep` it swims slower and you feel the rope. The herd's own mind is out of it meanwhile (`eggs.js` `led`)
- **A rope between two moving things**: `makeStrand({ n, long })` `.step(dt, a, b, { ground, clear })` gives points `.p` and how hard it pulls, `.pull` (0 to 1); `rope.js` `makeTube(material).lay(p, n)` draws them. `loopOf(M)` fits a ring to an animal's own neck, once for each kind
- **The rope bridge** (`bridge.js`): "Rope bridge" on the plan's panel (P): a click on each bank, green where it can hang, or why not (`spanOf`). On foot at either end it is hung, with a question first (`askBridge`: about the very numbers it costs). It dips under who is on it, swings with their steps and with the wind; one of yours of up to 600 kg comes over behind you, one at a time (`crossing.js`), a bigger one wades where it is shallow enough or waits on the bank; wild ones do not go on it. "Bridge down", from above, gives all of it back
  - Nothing is built on its ends, where you step on and off: `bridge.meets(q)` for a building's footprint (`stations.js` asks), `isle.fence.also` for a fence. In the water under its middle there is room (a water wheel)
  - A game shut while you stood on it is opened with you on it: by `G.at`, the place that was saved (`main.js`; `G.at.put` is where you were set down, which over deep water is somewhere else)
- **For trying**: `?give=rope:9,board:24,wood:4`, `?tame=horned`; `__game.systems.of.ropes.lead.start(id)`, `.bridge.lay([x, z], [x, z])` then `.bridge.hang(...)`
- **For the governor**: `quality.js` `ROPED` (`ropeFine`): how many pieces a rope has; at the least the thin ropes between a bridge's hand ropes and its boards are not drawn

## Weapons

**Clearing the ground** (`clear.js`; numbers `rules_weapons.js` `MACHETE`, `STUMP`): at a stump the sign says "Clear the stump" (any axe, 3 to 6 blows, half with an iron one, no question). With the machete in hand (workbench: 1 iron bar,

**What should I do?** (`advise.js`, tests `advise.test.mjs`): the first thing on your partner's sheet (O). `next.js` knows which step comes next; `advise(f, W)` says it in whole sentences, down to the very thing to fetch or make now, and asked again within `ORDERS.hints.again` seconds something else. Nothing done towards the next step for `hints.stuck` seconds and they say it by themselves, whoever leads.

**Turned any way**: a building's `turn` is in quarter turns and anything between. In the plan R turns by 15 degrees, held it goes on turning, with Snap by quarters; a water wheel goes the river's way by itself (`riverspot.js`). **Several ropes at once**: kneeling (C) with the rope chosen, the arrows or - and + say how many, and one question is asked for them all (`makesum.js`).

**The saw** (`saw.js`, its sums `sawleft.js`; numbers `rules_stations.js` `STATIONS.saw`): the lab's circular saw lies on a table in the fabricator room with a full battery of 12 cuts. What is built of cut logs (`rules_things.js` `saw: true`: trough, lookout, canoe, sawmill) wants it on you or in a crate near by and takes one cut; so does a batch of boards at the workbench, which cannot be made before the saw is found. The workbench comes first, then boards (4 from a log), then the crate (12 boards). What leads to power never wants it. The charger is made at the fabricator, placed from above, uses 1 power and gives a cut every 5 seconds.

**Both fabricators work** (`works.js` `made`): the small one and the large one each print by themselves, on the one switch and its 3 power.

**How a question is worded**: whole sentences, one fact in each, and a whole question at the end (`tests/counted.test.mjs` holds every one to it). One of two steps or more shows the written sum (`labs/holo-ui/askpics.js`, picture type `sum`).

**Looking up** (`view.js` `skyward`): from behind you the look goes on up into the sky once the view is at its lowest.
1 stick, 1 rope) the left button or a tap on the round mark swings it, held it goes on: what is low before you goes down, a clump of stems takes two blows, and an animal gets 20 points of harm, never on Friendly and never one of your own. What is cleared stays clear.
In the console: `__game.systems.of.clear.cut(yaw)`, `__game.isle.clear`.

`weapons.js` is one system (a line in `systems.js`); every number is in `rules_weapons.js`, stand-ins till the game's maker says. On Friendly nothing is aimed at anybody and no weapon is offered (`batch.js` `UNOFFERED`).
- `wield.js` how the body holds and moves them, laid over the grip (`labs/holo-ui/grip.js`): bow, spear raised and thrown, the stab, rifle and its bolt, gauss gun, the ballista's two grips. `STANCE` where feet, chest and head go, `TIMES` how long each move takes
- `flight.js` what flies, as plain sums: it falls exactly 1 m in so many metres, as its question says. An animal that walks is met where the sight was on it (`lead`), one that runs has to be led by eye; one behind the lab or a hill is not in the sight (`hidden`). `stuck.js` what stays where it struck, the glint, the trail. What it does to an animal is `isle.hit` (`labs/dino/minding.js`)
- `sight.js` the lines of light while you aim, and the row of what you have. `aimsum.js` the questions (no page needed), `aimpics.js` their pictures
- What a small animal brought down gives is `hunted.js`; a campfire roasts it (`campfire.js`)
- **The throwing net** (`net.js`): four ropes, by hand (`rules_things.js` `RECIPES`), held, aimed and thrown as the spear is, on Friendly too: it hurts nobody. Over a small animal its middle comes down on the back and its rim on the ground, and the animal lies down under it and tugs
  - How long, and what the animal does under it, is the island's: `labs/ecosystem-rt/tame.js` "under a net", its numbers in `tamerules.js` `net` (20 s, a hunter 8 s, up to 600 kg). Asked through `isle.tame`: `holds(a)` ('' or 'big', ...), `net(id, on)`, `under(id)` seconds left, `tug(id)` 0 to 1. A plant eater eats from a hand held out to it, and while it does the time stands still. A hunter under it cannot bite
  - How it falls and lies is `netsum.js`: `makeNet({ n })`, plain sums, tested. `linesOf` (`net.js`) measures an animal once from its own skin as round pieces from bone to bone; the net lies on those
  - It is in the pack or in `plain().nets`, never both and never neither, on whatever frame the page is shut (`tests/netpack.test.mjs`). A kept game has it lying where it was; in deep water it is pulled in by itself
  - For the governor: `quality.js` `NETTED` (`netFine`), places along a side: 17 or 11. For trying: `?at=out&quick&give=net:1,berries:20&scare=friendly`
- `ballista.js` a building like any other (`stations.js`); his model in pieces that move is `assets/built/ballista.glb`, made by one script from the model as he sent it
- Sleeping darts (`dart`, made at the bench, stand-in: a stick, a stone and six berries for four) go in the bow and the rifle instead of their own ammunition. The weapon's own key again, or a press on it in the row, puts them in; once more puts the weapon away, and it has its own in it the next time. While you aim it only changes over. The row shows which is in and how many. It never changes by itself while in your hand. A dart takes no health: where it lands `isle.drowse(id, 1, { from })` is called (labs/dino) in place of `isle.hit`; `isle.drowse(id, 0)` only asks `{ need, has, asleep }`. How many one of that weight needs: `labs/dino/darts.js`, one rule for the page, the questions and the island. The bodies are `dartshape.js`'s: the arrow with a pod on it, a short one for the rifle; both are taken up again as `dart`. Off an animal they spring some 2 m back the way they came, so none lies under one that has lain down. Their sounds are `bow dart`, `rifle dart` and, only in an animal, `dart lands`
- The question about them (`aimsum.js` `doses`) is asked once for each animal as you first take aim at it awake: how many darts, by its weight (only a meat eater; at a plant eater a dart is not let go). Till then its weight stands over it, afterwards the number; with the math off the number, and "3 of 8" once some are in. One that needs a single dart is no question
- For other systems, `G.of.weapons`: `thrust({ x, y, z }, on)` a stab with both hands at one spot (a fish), never at an animal, on Friendly too; `aiming`; `charge` `{ left, most }` of the gauss gun or null, `fill()`; `darts` true with darts in what you hold; `stop()`; `ball.job` somebody stands at a ballista
- To look at it: `?at=out&quick&give=spear:1,bow:1,arrow:20&scare=adventure&built=ballista:4:20`; `&aimkind=above` holds one kind of question (`count`, `marks`, `steps`, `tens`, `left`, `reach`, `above`, `clicks`, `charge`, `cm`, `part`, `table`, `between`)
## Old bones, and armour made of them

One system, `armour.js` (a line in `systems.js`); every number is in `rules_armour.js`, stand-ins till the game's maker says.
- `oldbones.js` skeletons long dead, half sunk, moss at their edges, single bones around each. Where they lie is a list made by rule, never by hand: `node mathozoic-island/tools/bone_sites.mjs` (two or three within a few minutes' walk of each landing place,
  in the clear, 1.5 m over the sea, off the paths of the lab). Loaded only when you come near one. The single bones are picked up by `loose.js` like stones; what is taken is in the save
- Helmet, chest plate, bracers, kilt are goods like any others (`rules_things.js`: `use: 'wear'`), made at the bench. **What you wear stays in its slot**: it weighs what it weighs, and anything no longer with you is no longer worn. `G.of.armour`: `on` a Set of ids, `wear(id)` on or off, `takes(who)` what is left of a blow (1 with nothing on)
- **Your partner's.** A second set is made like the first. While you carry pieces you do not wear and they have none of, the sign by them is "Give the armor" (`gives()`, `give()`): all of them at one press, and they put them on. The sheet you ask them by has "Armor back" (`back()`, as far as
  your pack has room). What they wear is not in your pack: `theirs`, `mate` in the save. `danger.js` takes its part off their blows as off yours
- `armourfit.js` puts his plates on a crew kit body, any of the five and any head: `const D = dressing(c, await loadArmour())`, `D.readying(list)` a generator that gets it ready a slice at a time, `D.wear(list)`, `D.step(dt)` each frame while the kilt is on.
  Plates stay stiff: each goes with one bone; the kilt's eight hang from their upper edge, are pushed by the thighs, and lie along a thigh that is lifted (sitting, riding). The cloth under a plate is drawn in, a lab coat's skirt is tucked up behind the belt, the hair goes while the helmet is on. Numbers for the fit: `FIT`, `HANG`. The helmet is hung by the eyes of the head it is on (they lie up to 3 cm apart from head to head), its front teeth just over them; how close it lies is a test
- Between two walls (`c.walls` 0 to 1 on the person: `canoe.js` sets it while somebody sits there, and clears it) the plates at the hips lie on top of the thighs instead of beside them. Your own arms (`arms.js`) are cut once, while loading; `again()` only swaps their sleeves and bracers
- What the pack says beside "Wearing" comes from one place, the page's `A.wearing()`: `carry.js` says field clothes or lab coat, `armour.js` puts its own over it while something is on
- `assets/armour/*.glb` his models, made smaller, not changed; `inside.json` how much room each has inside
- To look at it: `?at=out&quick&give=bonehelmet:1,bonechest:1,bonebracers:1,bonekilt:1`, then I and Wear; `?give=bone:22,rope:6&built=bench:4:21` to make it

## Your partner, asked for help

O anywhere, E beside them, by thumb a tap on them or on the marker over them (always there on a touch screen, outside; hurt and near, the tap helps them up): a small sheet of light with what can be asked. They answer aloud and go, with their own hands, until told otherwise; the marker says what they are at.

- `orders.js` the system: the sheet, the sign, the question before a load, the hints, the small help nobody asks for. `G.of.orders.calls('look out', { text })` for whoever sees something first; `.doing`, `.now`, `.next()`
- `jobs.js` what they do, one step after another: gather, build, watch, wait, run home. `jobrules.js` which tree, which spot, how many trips (plain, tested). `matework.js` their hands: a tool of their own, swings and stoops
- told to wait outside and hunted, they run home to the lab's own ground, stay till it is over (at night till it is light) and go back to the place; no way home: to you, or away from it (`jobs.js` `flees`, numbers `rules_orders.js` `flee`)
- `going.js` a long way on foot: found over the land a piece at a time, through gates, never over a fence, a bank or water; round what comes into it. Plain numbers, for anybody who walks by themselves
- `trek.js` the same for a place far off (over 75 m, up to 460): a rough search in squares of 4 m gives the legs, `going.js` walks each, and the next is looked for while the last is walked. The same calls as `going.js`. With it your partner leads you to iron from every landing place. While your hands are at something they wait, and lead on when it is done (`jobrules.js` `led`)
- `next.js` one list from empty hands to the message home, and how often it is said. Who leads: `RULES.who.titles` and `rules_orders.js` `ranks`. `hints.on: false` switches every hint off. The first steps, until the first axe, are told by any partner (`FIRST`); wood only with a tree near that your axe goes through, ore only with a pick on you
- `ordersheet.js` the sheet (its line figures too), `ordersum.js` its questions, `rules_orders.js` every number nobody has decided
