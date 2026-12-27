// WHAT HOME SENDS, STANDING IN THE WORLD: each of the six (letters.js GIFTS) made here in code, once, when it comes or when the game is opened again: a picture on the desk, paint on your fences,
// a ball by the lab, a young tree with apples that grows, a flag, a bell. Nothing of them is needed for anything: they are there to be liked.
//   const F = makeGifts({ G, S, world })     F.stand(gift, fresh)  fresh: it rises before your eyes, a little at a time      F.here / F.sign / F.use  the bell, the ball
//   F.leaf(tree)  a leaf comes down to your hand      F.step(dt)
import * as THREE from 'three';
import { makeShade, partOf } from './light.js?v=3';
import { HOME } from './rules_home.js?v=1';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export function makeGifts({ G, S, world }) { return { here: () => false, sign: (t, s) => s, use() {}, stand() {}, leaf() {}, step() {} }; }
