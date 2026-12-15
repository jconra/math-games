// INHERITANCE. Every animal carries 37 numbers from 0 to 1 (30 traits and 7 looks). A young animal takes each one as
// a mix of its two parents' (anywhere between them, a different mix for each gene) plus a small random change. That is
// all: selection is whatever lives long enough to breed.
import { NT, NG } from './traits.js?v=14';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
// (a founder of a species: each gene within `spread` of the species' own)
export function founder(base, rng, spread) {
  const g = new Float32Array(NG);
  for (let i = 0; i < NG; i++) g[i] = clamp01(base[i] + (rng.next() * 2 - 1) * spread);
  return g;
}
// (a young animal of two parents; `mut` is the size of the random change, `lookMut` how much bigger it is for the looks)
export function inherit(a, b, rng, mut, lookMut = 1.5) {
  const g = new Float32Array(NG);
  for (let i = 0; i < NG; i++) {
    const w = rng.next();
    g[i] = clamp01(a[i] * w + b[i] * (1 - w) + rng.gauss() * mut * (i >= NT ? lookMut : 1));
  }
  return g;
}
// (how different two animals' genes are: 0 the same; the typical gap across all 36 numbers)
export function distance(a, b) {
  let s = 0;
  for (let i = 0; i < NG; i++) { const d = a[i] - b[i]; s += d * d; }
  return Math.sqrt(s / NG);
}
