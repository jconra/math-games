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
// grade, 20 second ... the one step of the whole game, moved by every answer: step.js); G.turns, which kind of question has its turn (turns.js); G.of, the systems already there, by name; G.keys, what the
// keys do, as the page of settings lists it: G.keys.add('Right button', 'aim', { when }) puts a line in (keys.js).
// WHAT A PERSON CAN USE (a sign at a thing, E, the card, the ring, how you are walked, where your partner stands) goes through gather.js's `more`, as a gate does (build.js):
//   G.gather.more.push({ use, here, sign, before, update, mate, busy }), each thing it puts in `out` has `use` and `by`, that object itself
// ONE THAT THROWS is said once, loudly, and left out from then on, with what it last saved kept: the rest of the game goes on.
import { stepOf } from './step.js?v=4';
import { makeTurns } from './turns.js?v=1';
import { makeKeys } from './keys.js?v=2';

export const LIST = [
  ['tellus', () => import('./tellus.js?v=13')],          // (what is sent home, "Tell us", "Is this question confusing?": first, so that every answer is heard)
  ['weather', () => import('./weather.js?v=5')],          // (rain, thunderstorms, and what of them is heard)
  ['stations', () => import('./stations.js?v=26')],
  ['saw', () => import('./saw.js?v=2')],          // (the lab's circular saw: found on a table there, its battery, its charger)
  ['orders', () => import('./orders.js?v=27')],          // (your partner, asked for help)
  ['ore', () => import('./ore.js?v=4')],
  ['mend', () => import('./mend.js?v=8')],          // (a piece of the wall that was clawed at, mended)
  ['rack', () => import('./rack.js?v=7')],          // (the drying rack: meat and fish hung up to dry, and what smells it)
  ['tame', () => import('./tame.js?v=27')],          // a dinosaur of your own: fed, named, told to come or stay, ridden
  ['power', () => import('./power.js?v=26')],
  ['farm', () => import('./farm.js?v=16')],          // berry bushes and fruit trees you plant, and the fruit picked
  ['miner', () => import('./miner.js?v=16')],          // the robot miner at a place where ore is dug
  ['home', () => import('./home.js?v=24')],                 // the radio desk, the message home, the way there and back
  ['eggs', () => import('./eggs.js?v=26')],                 // nests, an egg carried home, the incubator, the hatching, a baby at your heels, the hatchery log
  ['ropes', () => import('./ropes.js?v=12')],          // (a lead rope for one of yours, and tying it up; the rope bridge)
  ['danger', () => import('./danger.js?v=24')],          // the nights: raptors at the fence, the T. rex in the storm, a blow, and waking up safe
  ['frogs', () => import('./frogs.js?v=1')],          // (frogs round the lab by night, which go quiet where something stands)
  ['weapons', () => import('./weapons.js?v=25')],          // spear, bow, rifle and gauss gun in the hand, aiming, hunting, the ballista
  ['clear', () => import('./clear.js?v=1')],          // (stumps dug out, and the machete's work: after the weapons, which swing it)
  ['fish', () => import('./fish.js?v=17')],          // (fish by the bank of any water, and a spear for them)
  ['defence', () => import('./defence.js?v=25')],         // what keeps the night off: the campfire, floodlights, the alarm, wire on the walls, the lookout, the turret
  ['canoe', () => import('./canoe.js?v=17')],          // (over deep water, two of you: after the defence, whose lookout has a floor of its own as this has)
  ['sit', () => import('./sit.js?v=1')],          // (X: you sit down where you stand)
  ['armour', () => import('./armour.js?v=12')],          // the old skeletons, and the dinosaur armour made of their bones: worn
  ['tunes', () => import('./tunes.js?v=2')],          // the music: a song now and then, and the hunters' own
  ['settings', () => import('./setpage.js?v=16')],          // (the page of settings, and the tools that can stay on the screen: last, so that Escape is everybody else's first)
];

export const BAD = { most: 3, secs: 5 };
export function makeSystems(G, list = LIST) {
  const kept = { ...(G.had || {}) }, on = [], of = {}, frame = () => new Promise((r) => (globalThis.requestAnimationFrame ? requestAnimationFrame(r) : setTimeout(r, 0)));
  const grade = () => { try { return stepOf(G.player); } catch (_) { return 0; } }, turns = makeTurns();
  // (a part that throws says so at once; it is taken out of the game when it goes on throwing, three times within some seconds: one bad moment, such as the last piece of a batch, does not take every bench from the island)
  const out = (s, e) => { const t = performance.now(); s.bad = (s.bad || []).filter((q) => t - q < BAD.secs * 1000); s.bad.push(t); console.error(e); const gone = !s.sys || s.bad.length >= BAD.most; if (gone) { const i = on.indexOf(s); if (i >= 0) on.splice(i, 1); } if (gone || !s.told) G.oops?.(`"${s.name}" ${gone ? 'stopped' : 'stumbled'}: ${e.message || e}`); s.told = true; };
  const each = (what, ...a) => { for (const s of [...on]) if (typeof s.sys[what] === 'function') try { s.sys[what](...a); } catch (e) { out(s, e); } };
  // (what is called on a part has to be something that can be called: a part whose own number or list has one of these names says so the moment it is there, and goes on)
  const CALLED = ['keys', 'step', 'above', 'draw', 'aside', 'plain'], named = (name, sys) => { for (const w of CALLED) if (sys[w] != null && typeof sys[w] !== 'function') { const t = `the part "${name}" has a "${w}" that is no function: systems.js calls that name`; console.error(t); G.oops?.(t); } };
  const keys = makeKeys({ tools: () => G.carry?.A.row().length || 5 });
  const S = {
    of, get on() { return on.map((s) => s.name); }, get busy() { return on.some((s) => s.sys.busy); }, keys: () => each('keys'), step: (dt) => each('step', dt), above: (dt) => each('above', dt), draw: (r) => each('draw', r),
    aside() { let some = false; for (const s of [...on]) if (typeof s.sys.aside === 'function') try { some = !!s.sys.aside() || some; } catch (e) { out(s, e); } return some; }, get holds() { return on.some((s) => s.sys.holds); },
    // (one that is not there yet, or that this build does not know, keeps what was saved of it)
    plain() { for (const s of [...on]) if (typeof s.sys.plain === 'function') try { kept[s.name] = s.sys.plain(); } catch (e) { out(s, e); } return { ...kept }; },
    async load() { for (const [name, get] of list) { if (of.stations || !G.unseen?.()) await frame(); /* (a saved game, behind its slide still: what stands there is not kept waiting) */ try { const m = await get(), sys = await m.make(Object.create(G, { had: { value: kept[name] ?? null }, grade: { value: grade }, turns: { value: turns }, of: { value: of }, keys: { value: keys } })); of[name] = sys; named(name, sys); on.push({ name, sys }); } catch (e) { out({ name }, e); } } return S; },
  };
  return S;
}
