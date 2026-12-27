// AN EGG AS TIME GOES BY: plain sums, no page (tests/eggtime.test.mjs). In your arms it cools; in the incubator it is warmed, and once it has been said how warm, its days go by, as long as there is power. Nothing ever harms it.
//   an egg in an incubator: { kind, form, sex: null (not chosen yet) | 1 (a girl) | 0, warm (°F now), damp (percent; not there: an egg from before there was a dial, which lies as damp as it likes), gone (days in it, warm), turned (the day it was last turned), roll, token }
import { EGGS } from '../../labs/dino/eggkinds.js?v=1';
import { INCUBATOR as R, EGG, DAMP } from './rules_eggs.js?v=3';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// how an egg lies in the bowl: a round one on its end, a little over; a long one on its side
export const lieOf = (kind) => ({ round: 0.42, oval: 0.62, long: 1.36 }[EGGS[kind].form]);
export const likes = (kind, sex) => EGGS[kind].likes + (sex === null || sex === undefined ? 0 : sex ? R.either : -R.either);
export const left = (e) => Math.max(0, EGGS[e.kind].days - e.gone), warmNow = (e) => Math.round(e.warm);
// how damp it lies, how far that is from what it likes (under 0: too dry), and the share of its pace it gets on at; the dial a press on or back; the days it still takes as it lies now
export const dampOf = (e) => e.damp ?? DAMP[e.kind], dampOff = (e) => dampOf(e) - DAMP[e.kind], paceOf = (e) => 1 - (1 - R.damp.slow) * Math.min(1, Math.abs(dampOff(e)) / R.damp.far);
export const pressed = (e, by) => clamp(dampOf(e) + by * R.damp.press, R.damp.least, R.damp.most), takes = (e) => left(e) / paceOf(e);
// (in whole days, as the sentence under it says them: 0 is today)
export const daysToGo = (e) => { const d = takes(e); return d < 0.75 ? 0 : Math.max(1, Math.round(d)); };
export function daysWord(e) { const d = takes(e), off = dampOff(e); if (off && e.sex !== null && d > 0.12) return (off < 0 ? 'Too dry' : 'Too damp') + ': it takes longer'; if (d <= 0) return 'It is hatching'; if (d <= 0.12) return 'It hatches any moment'; const n = daysToGo(e); if (!n) return 'It hatches today'; return n === 1 ? 'It hatches in 1 day' : `It hatches in ${n} days`; }
// ONE STEP OF AN EGG IN IT (plain sums): secs seconds go by, with power or without
export function kept(e, secs, power) { const to = power && e.sex !== null ? likes(e.kind, e.sex) : power ? EGGS[e.kind].likes - R.either : EGG.air, k = (power ? R.warms : R.cools) * secs; e.warm += clamp(to - e.warm, -Math.max(k, R.cools * secs), k); if (power && e.sex !== null) e.gone = Math.min(EGGS[e.kind].days, e.gone + secs / R.day * paceOf(e)); return e; }
// how warm an egg out of its nest is after t seconds in your arms: a share, 1 as it lay to 0 as cold as the air; and in °F
export const warmth = (t) => clamp(1 - t / EGG.cools), degrees = (kind, t) => Math.round(EGG.air + (EGGS[kind].likes - R.either - 2 - EGG.air) * warmth(t));
