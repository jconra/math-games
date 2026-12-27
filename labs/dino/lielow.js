// AN ANIMAL LYING LOW IS DRAWN LYING LOW (ECOSYSTEM RT29). In the run a small animal, or a raptor in cover, "lies low" while a hunter is near: it lies
// still and awake. The driver (driver.js) knows only an animal that rests: it plays LieDown, then Sleep and Curl, its head on the ground. So the page
// hands the driver a resting animal for one that lies low (it goes down and gets up by the driver's own LieDown, played forward and back), and this
// keeps it awake: in place of Sleep and Curl it holds the end of LieDown, down on its belly with its head up, breathing. Plain JavaScript, tested headless.
// It is up and away in one move when it bolts or walks off: the driver's getting up takes a second and a half, and one already running would slide along on
// its belly for that long (10 m or more, a raptor); so its legs go at once and its body comes up over them (`goes`).
//   const low = makeLieLow({ info: (model) => clips.json's clip list of it })
//   each frame, before the driver's step, for each animal: low.goes(id, isLow, speed, crowd.drivers.get(id))
//   and after it: pose = low.step(id, isLow, model, pose, dt)   pose: the driver's answer { a: { clip, t, w, loop }, b, ... }
import { STILL, TRAVEL } from './driver.js?v=10';
const ASLEEP = new Set(['Sleep', 'Curl']), DOWN = 'LieDown';
export const WAKE = 0.6;     // s: from its head down asleep to its head up, and back
export const WATCH = 2;      // s: done lying low but still down, it keeps its head up this long before it sleeps (most get up sooner)
export const BREATH = 0.16;  // s of LieDown it rises and sinks by as it breathes (about a centimetre on a raptor)
export const UP = [0.8, 0.35], FAST = 6;   // s: from its belly to its feet as it walks off, and as it bolts (at FAST m/s and over)
const ease = (k) => k * k * (3 - 2 * k);
export function makeLieLow({ info }) {
  const K = new Map();   // (each animal that has lain low of late: k how awake, 0 to 1; s how long it has held so, for its breath; off how
  // long since it was done lying low; up how long it is to take to its feet, once it goes)
  // (an animal's own breath: 2.6 to 3.8 seconds, so two side by side are never in step)
  const breath = (id) => 2.6 + 1.2 * (((id * 0.6180339887) % 1 + 1) % 1);
  return {
    // (`d`: what the driver keeps of this animal. One that was lying low and is on its way no longer counts as lying, so the driver goes straight to its walk or run)
    goes(id, isLow, v, d) {
      const m = K.get(id); if (!m || !d) return;
      if (!isLow && v >= STILL && d.lying && !d.rising) { d.lying = false; m.up = UP[0] + (UP[1] - UP[0]) * Math.min(1, v / FAST); }
      else if (m.up && d.prev && d.cur && TRAVEL.has(d.cur.clip)) { d.fadeT = m.up; m.up = 0; }
    },
    step(id, isLow, model, p, dt) {
      let m = K.get(id); if (!isLow && !m) return p;
      const sp = info(model), ld = sp && sp[DOWN]; if (!p || !ld) return p;
      const list = p.b ? [p.a, p.b] : [p.a], asleep = list.some((q) => ASLEEP.has(q.clip));
      if (!m) K.set(id, m = { k: asleep ? 0 : 1, s: 0, off: 0, up: 0 }); m.off = isLow ? 0 : m.off + dt;
      // (it wakes, or falls asleep, over WAKE; while the driver has it on its feet or going down there is nothing to see, so it is awake at once when next down;
      // getting up it stays awake to the end)
      if (ASLEEP.has(p.a.clip)) m.k = Math.max(0, Math.min(1, m.k + (isLow ? dt : m.off > WATCH ? -dt : 0) / WAKE)); else if (!asleep) { if (!isLow) { K.delete(id); return p; } m.k = 1; }
      if (!asleep) { m.s = 0; return p; }
      if (m.k <= 0) { K.delete(id); return p; }
      const k = ease(m.k), held = ld[0] - BREATH * 0.5 * (1 - Math.cos(m.s / breath(id) * 2 * Math.PI)); m.s += dt;
      // (the driver's one or two clips, the awake share of any asleep one given to the held pose)
      const out = []; let w = 0, tw = 0; const add = (q, x) => { if (x > 1e-4) out.push({ ...q, w: x }); };
      for (const q of list) if (ASLEEP.has(q.clip)) { w += q.w * k; tw += q.w * k * held; add(q, q.w * (1 - k)); } else if (q.clip === DOWN) { w += q.w; tw += q.w * q.t; } else add(q, q.w);
      if (w > 1e-4) out.push({ clip: DOWN, t: tw / w, w, loop: false });
      out.sort((x, y) => y.w - x.w); if (out.length > 2) out.length = 2; const all = out.reduce((s, q) => s + q.w, 0); for (const q of out) q.w /= all;
      return { ...p, a: out[0], b: out[1] || null };
    },
    keep(ids) { for (const id of K.keys()) if (!ids.has(id)) K.delete(id); },
  };
}
