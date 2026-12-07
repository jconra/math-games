// Seeded random numbers for the Flora Library: the same seed always grows the same plant and paints the same picture.
//   mulberry32(seed) -> a function giving 0..1;  hash(a, b, ...) -> a 32-bit number from several (so every branch has
//   its own stream, and leaving one branch out never changes the others)
export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function hash(...ns) {
  let h = 0x9e3779b9;
  for (const n of ns) {
    h ^= (n | 0) + 0x9e3779b9 + (h << 6) + (h >>> 2);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
  }
  return h >>> 0;
}
// a stream with the usual helpers
export function stream(seed) {
  const r = mulberry32(seed);
  r.range = (a, b) => a + (b - a) * r();
  r.pick = (list) => list[Math.floor(r() * list.length) % list.length];
  r.sign = () => (r() < 0.5 ? -1 : 1);
  r.bell = () => (r() + r() + r() - 1.5) / 1.5;          // roughly bell-shaped, -1..1
  return r;
}
