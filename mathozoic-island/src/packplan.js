// WHICH RAPTORS COME TONIGHT, FROM WHERE AND WHAT FOR (pack.js asks it as a pack is called). Plain arithmetic, no page (tests/pack.test.mjs).
// THEY REMEMBER: the same ones come again; where one found a way in last time is looked at first; after you hurt one they come from another side, and do not call. Some nights it is one alone, which goes along outside the
// fence with you and tries nothing. Some nights one of them has an eye on your partner's work gloves. What they can do is never changed by it: a whole fence holds, and a face at the gap turns them, always.
//   planOf(seed, day, had, { fence, gloves }) -> { n (1, or null: as many as the night says), ids, from, first, quiet, follow, glove }
//     had: { ids: [those of last time], from: the side they came from, gap: where one got in or found a way (a direction from the lab, radians), hurt: one was hurt, thief: the one that has a glove already }
import { DANGER } from './rules_danger.js?v=12';
const P = DANGER.pack2, mix = ([a, b], t) => a + (b - a) * t, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const dice = (seed, day, k) => { let h = (Math.imul((seed >>> 0) + 7, 2654435761) ^ Math.imul(day + 11, 1597334677) ^ Math.imul(k + 31, 374761393)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function planOf(seed, day, had = {}, { fence = false, gloves = 0 } = {}) {
  const thief = had.thief || 0, glove = gloves > 0 && day >= P.glove.day && dice(seed, day, 1) < P.glove.share, follow = !glove && fence && !had.hurt && day >= P.alone.day && dice(seed, day, 2) < P.alone.share, ids = [...new Set([...(glove && thief ? [thief] : []), ...(had.ids || []), ...(thief ? [thief] : [])])].filter(Boolean);
  const o = { n: follow ? 1 : null, ids, follow, glove, quiet: !!had.hurt || follow }; if (Number.isFinite(had.gap) && !follow) o.first = had.gap;
  if (had.hurt && Number.isFinite(had.from)) o.from = wrap(had.from + mix(P.turn, dice(seed, day, 3))); return o;
}
