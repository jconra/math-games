// AN EGG AS TIME GOES BY: plain sums, no page (tests/eggtime.test.mjs). In your arms it cools; in the incubator it is warmed, and once it has been said how warm, its days go by, as long as there is power. Nothing ever harms it.
//   an egg in an incubator: { kind, form, sex: null (not chosen yet) | 1 (a girl) | 0, warm (°F now), gone (days in it, warm), turned (the day it was last turned), roll, token }
import { EGGS } from '../../labs/dino/eggkinds.js?v=1';
import { INCUBATOR as R, EGG } from './rules_eggs.js?v=1';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// how an egg lies in the bowl: a round one on its end, a little over; a long one on its side
export const lieOf = (kind) => ({ round: 0.42, oval: 0.62, long: 1.36 }[EGGS[kind].form]);
export const likes = (kind, sex) => EGGS[kind].likes + (sex === null || sex === undefined ? 0 : sex ? R.either : -R.either);
export const left = (e) => Math.max(0, EGGS[e.kind].days - e.gone), warmNow = (e) => Math.round(e.warm);
export function daysWord(e) { const d = left(e); if (d <= 0) return 'It is hatching'; if (d <= 0.12) return 'It hatches any moment'; if (d < 0.75) return 'It hatches today'; const n = Math.round(d); return n <= 1 ? 'It hatches in 1 day' : `It hatches in ${n} days`; }
// ONE STEP OF AN EGG IN IT (plain sums): secs seconds go by, with power or without
export function kept(e, secs, power) { const to = power && e.sex !== null ? likes(e.kind, e.sex) : power ? EGGS[e.kind].likes - R.either : EGG.air, k = (power ? R.warms : R.cools) * secs; e.warm += clamp(to - e.warm, -Math.max(k, R.cools * secs), k); if (power && e.sex !== null) e.gone = Math.min(EGGS[e.kind].days, e.gone + secs / R.day); return e; }
// how warm an egg out of its nest is after t seconds in your arms: a share, 1 as it lay to 0 as cold as the air; and in °F
export const warmth = (t) => clamp(1 - t / EGG.cools), degrees = (kind, t) => Math.round(EGG.air + (EGGS[kind].likes - R.either - 2 - EGG.air) * warmth(t));
