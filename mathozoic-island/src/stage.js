// WHAT THE SMALL START HANDS TO THE GAME (start.js fills it in, main.js reads it): a new game shows the conference room and its slides seconds after the
// page is asked for, and main.js makes everything else behind them, on the same renderer. Without the slides (?at=, ?quick, ?hold)
// `on` is false, every call here does nothing, and main.js starts as it always has, behind the turning rings. No page and no three.js here.
//   saved        a saved game, behind its own two slides, "Welcome back" (start.js): it goes on where you were, and there is nobody at the table
//   fresh        a new game was asked for (?new, or "New game" on that slide): a player of its own beside the others kept (save.js)
//   player       whose saved game is gone on with (save.js: their id; null: the one played last)
//   on           the slides are up: the picture is the start's
//   renderer     the page's one renderer, made already (null: make it)
//   frame(fn)    fn on the next frame, before the start draws its own picture: whatever main.js draws meanwhile is never seen
//   table        the people round the table (table.js), made already; null: there are none yet, and main.js makes them itself
//   chosen()     a promise: the two of you, { me, partner } as cast.js tidyTwo gives them, as they are just now: the game is made of these, whatever the player still does
//   recast       main.js puts its own call here: async (two) => the game's two changed for these. Asked for on the last slide if somebody else was picked, or changed, meanwhile;
//                so the way back to the people stays open until that slide is left, and the long work never waits for the picking
//   math()       are there to be questions (null: nobody has said)
//   scare()      how scary: 'friendly', 'adventure' or 'scary' (null: nobody has said)
//   busy()       true while the picture is wanted for something else (the view on its way to someone, somebody just pressing a key): long work waits a moment
//   mark(step)   a step of the making is done (deck.js SHARE)
//   sounds       what is heard (sounds.js), made by the start straight after the first picture: the slides' own few, and main.js goes on with the very same. null: not there yet, and nothing is heard
//   ready(fn)    everything is made. fn() as the player leaves the last slide: the game begins on that very frame
//   glide(dt, camera)   the camera's way from the seat to where the game has just put it: call each frame after that; false once it is there
//   picture      { texture(), uniforms, machine }: what stands on the screen as the slides are left, for the lab's own projector to go on from, and the
//                hologram of the machine, to be let go
// (seconds one slide takes to melt into the next, by the clock and not by the picture: two slides' words over each other can't be read)
export const MELT = 0.25;
export const STAGE = { on: false, saved: false, fresh: false, player: null, renderer: null, frame: (fn) => requestAnimationFrame(fn), table: null, sounds: null, chosen: async () => null, recast: null, math: () => null, scare: () => null, busy: () => false, mark() {}, ready() {}, glide: () => false, picture: null };
