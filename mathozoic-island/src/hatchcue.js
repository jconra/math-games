// WHEN WHAT HAPPENS as an egg hatches (hatch.js), seconds from the first knock: plain data and sums (tests/hatch.test.mjs). Set by eye, and free to change but for their order: it rocks, cracks, a piece falls, a snout, it is out, it looks at you
export const CUE = {
  // pushes from inside: when each is, and how hard
  rocks: [[0.5, 0.6], [2.3, 0.85], [4.1, 1], [5.7, 0.8], [7.0, 1.1]],
  cheeps: [1.3, 4.7, 8.9, 11.0, 13.4, 16.6, 22.4, 27.0],
  // the crack runs on: from when, to how much of the shell
  cracks: [[2.5, 0.3], [4.3, 0.62], [5.9, 1]],
  born: 3.0, push: 6.4, hole: 7.6, snout: 8.0, burst: 11.4, out: 13.0,
  // your arms: reach for it; it is up; it is at your chest; down again; on the ground
  lift: 15.2, up: 16.3, arms: 17.7, down: 19.6, ground: 21.2,
  // its legs, after that: [when, how far down it is: 1 lying, 0 standing]
  legs: [[21.2, 1], [21.9, 1], [23.0, 0.45], [23.6, 0.62], [24.0, 0.92], [24.9, 0.92], [26.2, 0.12], [26.6, 0.2], [27.0, 0]], shake: 27.6, end: 29.6,
};
export const STAGES = [['rocks', 0], ['cracks', 2.5], ['snout', CUE.hole], ['out', CUE.burst], ['lift', CUE.lift], ['legs', CUE.ground], ['done', CUE.end]];
export const stageOf = (t) => { let s = 'rocks'; for (const [n, a] of STAGES) if (t >= a) s = n; return s; };
// how far over it leans, toward you and to the side, radians
export function rock(t) { let a = 0, b = 0; for (const [at, k] of CUE.rocks) { const u = (t - at) / 1.15; if (u <= 0 || u >= 1) continue; const e = Math.sin(u * Math.PI) ** 1.5 * k; a += Math.sin(u * 25) * 0.085 * e; b += Math.sin(u * 19 + 1) * 0.07 * e; } return [a, b]; }
