// SPACE SUITS ON A WORLD WITH NO AIR (SUITS 1). The game's maker, 2026-12-02: "I think anyone going on the moon needs to
// have a helmet on"; "The androids don't need a space suit. Everyone else should get a space suit"; "In the airlock it
// should just change the body type to the space suit body as the doors cycle".
//
// WHO: everyone of the crew kit outside on a world with no air (the land's kind.air false: the moon) wears the space
// suit, the men's on the men's skeleton and the women's on the women's (crew.json spaceMan, spaceWoman), their own head,
// hands, skin, hair and eyes kept, with its helmet (kit/helmet.js: HELMET.worn); but an android (a body that brings its
// own head: src/maker.js brings, Captain Vega's too) never: it keeps its own body (and Vega his own helmet).
// WHERE: only outside, and only where there is no air: inside the ship and the station, and anywhere on a world with
// air, everyone dresses as now.
// WHEN: in the airlock, while both its doors are shut (src/airlock.js: one door is always shut): whoever is in the half of
// it by its outer door (on their way out) is in the suit, whoever is in the half by its inner door (on their way in)
// in their own clothes. No animation, no fade: the body is swapped while the doors are shut. Anyone found outside out
// of a suit, or inside in one, some other way (the run's skip putting everyone in their place, a walker put where they
// were going by the long-wait alarm, the run's start) is dressed for where they are at once; the rigs count those
// (dressNow's `how`), so a swap anywhere but the shut airlock is never quiet.
// THE RESCUED sleep in their pods out on the moon, so they are found in the suit and change back to their own clothes
// (their crew position's uniform: src/sleeper.js) in the airlock on the way in.
//
//   SPACESUIT { m, f }                 the space suit for each skeleton
//   HELMET.worn                        the helmet the suits are worn with ('pilot' until the game's maker picks)
//   isAndroid(recipe)                  an android's body (never suited)
//   suitRecipe(recipe, skeletonOf)     that person in the space suit: their own head, hair, hands, skin, eyes and size
//   dressNow({ air, android, where, half, shut, worn })   -> { wear: 'suit' | 'own', how: 'lock' | 'place' | null }
//       where: 'inside' (the ship's rooms), 'airlock', 'outside'; half: 'outer' | 'inner' (in the airlock: src/airlock.js
//       lockHalf); shut: both its doors shut; worn: what they wear now. how: 'lock' swapped in the shut airlock, 'place'
//       dressed for where they are (not in the airlock), null: nothing to change
import { brings } from './maker.js';

export const SPACESUIT = { m: 'spaceMan', f: 'spaceWoman' };
// (the helmet: 'pilot', the game's maker's portfolio helmet, until he picks between it and 'made': kit/helmet.js)
export const HELMET = { worn: 'pilot' };

export const isAndroid = (recipe) => !!(recipe && brings(recipe.suit));

// that person in the space suit of their skeleton (the suit they wear now: skeletonOf(suit id) -> 'm' | 'f'), with the
// suit's own hands (their skin tone on them), their head, hair, colours (skin, hair, eyes, freckles; the job's colour on
// the suit's marks) and size; null for an android
export function suitRecipe(recipe, skeletonOf) {
  if (!recipe || isAndroid(recipe)) return null;
  const suit = SPACESUIT[skeletonOf(recipe.suit)] || SPACESUIT.m;
  const { uniform, ...colours } = recipe.colours || {};
  const R = { ...recipe, suit, colours, helmet: HELMET.worn };
  delete R.hand;
  return R;
}

export function dressNow({ air = true, android = false, where = 'inside', half = null, shut = false, worn = 'own' } = {}) {
  const want = (w) => ({ wear: w, how: w === worn ? null : where === 'airlock' ? 'lock' : 'place' });
  if (android || air) return want('own');
  if (where === 'outside') return want('suit');
  if (where === 'inside') return want('own');
  // (in the airlock: only while both its doors are shut, by the half they are in; else as they are)
  if (shut && (half === 'outer' || half === 'inner')) return want(half === 'outer' ? 'suit' : 'own');
  return { wear: worn, how: null };
}
