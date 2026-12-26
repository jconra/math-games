// WHAT THE SMALL START HANDS TO THE GAME (start.js fills it in, main.js reads it): a new game shows the conference room and its slides seconds after the
// page is asked for, and main.js makes everything else behind them, on the same renderer. Without the slides (a saved game, ?at=, ?quick, ?hold)
// `on` is false, every call here does nothing, and main.js starts as it always has, behind the turning rings. No page and no three.js here.
//   on           the slides are up: the picture is the start's
//   renderer     the page's one renderer, made already (null: make it)
//   frame(fn)    fn on the next frame, before the start draws its own picture: whatever main.js draws meanwhile is never seen
//   pace         how many milliseconds of a frame the making may take: few while the view is on its way to someone, so that it goes smoothly
//   table        the people round the table (table.js), made already; null: there are none yet, and main.js makes them itself
//   chosen()     a promise: the two of you, { me, partner } as cast.js tidyTwo gives them, once the player has gone past both slides that ask; from then on it can't be changed
//   math()       are there to be questions (null: nobody has said)
//   mark(step)   a step of the making is done (deck.js SHARE)
//   ready(fn)    everything is made. fn() as the player leaves the last slide: the game begins on that very frame
//   glide(dt, camera)   the camera's way from the seat to where the game has just put it: call each frame after that; false once it is there
//   picture      { texture(), uniforms, machine }: what stands on the screen as the slides are left, for the lab's own projector to go on from, and the
//                hologram of the machine, to be let go
// (seconds one slide takes to melt into the next, by the clock and not by the picture: two slides' words over each other can't be read)
export const MELT = 0.25;
export const STAGE = { on: false, renderer: null, frame: (fn) => requestAnimationFrame(fn), pace: 24, table: null, chosen: async () => null, math: () => null, mark() {}, ready() {}, glide: () => false, picture: null };
