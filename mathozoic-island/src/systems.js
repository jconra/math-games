// THE SYSTEMS: what the island grew after the first axe (tame animals, machines, power, the nights ...). Each is a file of its own, joined to the game here and nowhere else: a new one is
// ONE LINE IN `LIST`. They are asked for once you are out and the planning (base.js) and the making (craft.js) are there, one after another with a frame between, and never before:
// a new game begins no later for them.
//   const S = makeSystems(G)     S.load() -> when all are there     S.keys(), S.step(dt), S.above(dt), S.draw(renderer), S.busy, S.aside(), S.holds, S.plain(), S.of[name] what a system gave back
// A SYSTEM'S FILE has `export async function make(G)`, which gives back an object with any of these (each may be left out):
//   keys()       first thing each frame, before anything else has the keys: input.tap(code) takes a key for yourself
//   step(dt)     each frame the island runs, after you, your partner and the view have moved, before the signs
//   above(dt)    each frame while the view is up over the base: nothing else is stepped then
//   draw(r)      its own screen of light, over the pack's
//   busy         true while it has you (a page of it is up): no sign at the door, and no other sign
//   aside()      the view from above is wanted (P): shut your page, put your question away, let go of the hands, at once; what was paid for is finished or given back, nothing is lost. Gives back
//                true if there was something to put away (it is given a moment to fold). After it `busy` is over
//   holds        true while the view from above must not open at all: at home, on the way through, waking up
//   plain()      what of it the save keeps: plain data, small. The next time it is there as G.had
// G IS WHAT main.js HANDS THEM (its `joined`), and besides: G.had, this system's own part of the save, or null; G.grade(), how far the child is in the math (0 kindergarten, 10 first
// grade, 20 second ... the one step of the whole game, moved by every answer: step.js); G.of, the systems already there, by name; G.keys, what the
// keys do, as the page of settings lists it: G.keys.add('Right button', 'aim', { when }) puts a line in (keys.js).
// WHAT A PERSON CAN USE (a sign at a thing, E, the card, the ring, how you are walked, where your partner stands) goes through gather.js's `more`, as a gate does (build.js):
//   G.gather.more.push({ use, here, sign, before, update, mate, busy }), each thing it puts in `out` has `use` and `by`, that object itself
// ONE THAT THROWS is said once, loudly, and left out from then on, with what it last saved kept: the rest of the game goes on.
import { stepOf } from './step.js?v=1';
import { makeKeys } from './keys.js?v=1';

export const LIST = [
  ['tellus', () => import('./tellus.js?v=2')],          // (what is sent home, "Tell us", "Is this question confusing?": first, so that every answer is heard)
  ['weather', () => import('./weather.js?v=2')],          // (rain, thunderstorms, and what of them is heard)
  ['stations', () => import('./stations.js?v=7')],
  ['orders', () => import('./orders.js?v=6')],          // (your partner, asked for help)
  ['ore', () => import('./ore.js?v=4')],
  ['tame', () => import('./tame.js?v=6')],          // a dinosaur of your own: fed, named, told to come or stay, ridden
  ['power', () => import('./power.js?v=6')],
  ['farm', () => import('./farm.js?v=4')],          // berry bushes and fruit trees you plant, and the fruit picked
  ['miner', () => import('./miner.js?v=4')],          // the robot miner at a place where ore is dug
  ['home', () => import('./home.js?v=6')],                 // the radio desk, the message home, the way there and back
  ['eggs', () => import('./eggs.js?v=5')],                 // nests, an egg carried home, the incubator, the hatching, a baby at your heels, the hatchery log
  ['ropes', () => import('./ropes.js?v=1')],          // (a lead rope for one of yours, and tying it up; the rope bridge)
  ['danger', () => import('./danger.js?v=5')],          // the nights: raptors at the fence, the T. rex in the storm, a blow, and waking up safe
  ['weapons', () => import('./weapons.js?v=4')],          // spear, bow, rifle and gauss gun in the hand, aiming, hunting, the ballista
  ['fish', () => import('./fish.js?v=1')],          // (fish by the bank of any water, and a spear for them)
  ['defence', () => import('./defence.js?v=5')],         // what keeps the night off: the campfire, floodlights, the alarm, wire on the walls, the lookout, the turret
  ['tame', () => import('./tame.js?v=7')],          // a dinosaur of your own: fed, named, told to come or stay, ridden
  ['power', () => import('./power.js?v=7')],
  ['farm', () => import('./farm.js?v=5')],          // berry bushes and fruit trees you plant, and the fruit picked
  ['miner', () => import('./miner.js?v=5')],          // the robot miner at a place where ore is dug
  ['home', () => import('./home.js?v=7')],                 // the radio desk, the message home, the way there and back
  ['eggs', () => import('./eggs.js?v=6')],                 // nests, an egg carried home, the incubator, the hatching, a baby at your heels, the hatchery log
  ['danger', () => import('./danger.js?v=6')],          // the nights: raptors at the fence, the T. rex in the storm, a blow, and waking up safe
  ['weapons', () => import('./weapons.js?v=5')],          // spear, bow, rifle and gauss gun in the hand, aiming, hunting, the ballista
  ['fish', () => import('./fish.js?v=2')],          // (fish by the bank of any water, and a spear for them)
  ['defence', () => import('./defence.js?v=6')],         // what keeps the night off: the campfire, floodlights, the alarm, wire on the walls, the lookout, the turret
  ['canoe', () => import('./canoe.js?v=1')],          // (over deep water, two of you: after the defence, whose lookout has a floor of its own as this has)
  ['armour', () => import('./armour.js?v=1')],          // the old skeletons, and the dinosaur armour made of their bones: worn
  ['settings', () => import('./setpage.js?v=5')],          // (the page of settings, and the tools that can stay on the screen: last, so that Escape is everybody else's first)
];

export function makeSystems(G, list = LIST) {
  const kept = { ...(G.had || {}) }, on = [], of = {}, frame = () => new Promise((r) => (globalThis.requestAnimationFrame ? requestAnimationFrame(r) : setTimeout(r, 0)));
  const grade = () => { try { return stepOf(G.player); } catch (_) { return 0; } };
  const out = (s, e) => { const i = on.indexOf(s); if (i >= 0) on.splice(i, 1); console.error(e); G.oops?.(`"${s.name}" stopped: ${e.message || e}`); };
  const each = (what, ...a) => { for (const s of [...on]) if (typeof s.sys[what] === 'function') try { s.sys[what](...a); } catch (e) { out(s, e); } };
  // (what is called on a part has to be something that can be called: a part whose own number or list has one of these names says so the moment it is there, and goes on)
  const CALLED = ['keys', 'step', 'above', 'draw', 'aside', 'plain'], named = (name, sys) => { for (const w of CALLED) if (sys[w] != null && typeof sys[w] !== 'function') { const t = `the part "${name}" has a "${w}" that is no function: systems.js calls that name`; console.error(t); G.oops?.(t); } };
  const keys = makeKeys({ tools: () => G.carry?.A.row().length || 5 });
  const S = {
    of, get on() { return on.map((s) => s.name); }, get busy() { return on.some((s) => s.sys.busy); }, keys: () => each('keys'), step: (dt) => each('step', dt), above: (dt) => each('above', dt), draw: (r) => each('draw', r),
    aside() { let some = false; for (const s of [...on]) if (typeof s.sys.aside === 'function') try { some = !!s.sys.aside() || some; } catch (e) { out(s, e); } return some; }, get holds() { return on.some((s) => s.sys.holds); },
    // (one that is not there yet, or that this build does not know, keeps what was saved of it)
    plain() { for (const s of [...on]) if (typeof s.sys.plain === 'function') try { kept[s.name] = s.sys.plain(); } catch (e) { out(s, e); } return { ...kept }; },
    async load() { for (const [name, get] of list) { await frame(); try { const m = await get(), sys = await m.make(Object.create(G, { had: { value: kept[name] ?? null }, grade: { value: grade }, of: { value: of }, keys: { value: keys } })); of[name] = sys; named(name, sys); on.push({ name, sys }); } catch (e) { out({ name }, e); } } return S; },
  };
  return S;
}
