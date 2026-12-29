// WHAT A GAME KEEPS OF ITS LOADING FOR THE NEXT TIME (shared/kept.js, the browser's own store): what is long to make and comes out the same every time here, in place of making it anew. Each hangs on the files
// it is made by, with their numbers: when one of those has changed it is made again. Written some seconds after you are outside, a little at a time. ?kept=0: nothing found and nothing kept.
//   const K = makeKeeping({ renderer, turn, place, off })      asked for at once, all of it
//   K.mirrors    for makeLab (labs/wormhole/lab.js kept): what the lab's shiny things mirror
//   K.flats      for makeIsland (labs/dino/bodies.js flatSteps): the far animals' pictures
//   K.memo       for the crew (pi-nebula/kit/crew.js lib.memo): hair fitted to heads, arms to seats
//   K.programs(list, first)     the graphics card's programs
//   K.later(fn)  fn() -> promise, to be done once K.write() is called; one after another
import * as THREE from 'three';
import { makeKept, signOf, sizes, readBack } from '../../shared/kept.js';
import { pack, markOf } from '../../shared/links.js';
// (the labs' files have numbers; pi-nebula's have none: how large each is stands for it)
const LAB = /labs\/wormhole\/|labs\/dino\/(air|lamps|daylight)/, KIT = /\/pi-nebula\/(kit|src\/planet)\/(?!crew|hair|clips|suit)[\w-]+\.js$/, BEASTS = /labs\/dino\/(bodies|models|modelnames|steps|gpuwait|air|lamps|clips)/;
export function makeKeeping({ renderer, turn, place = 0, off = false }) {
  const S = makeKept('mathozoic', { off }), jobs = [], files = [...new Set([...document.querySelectorAll('link[rel=modulepreload]')].map((l) => l.getAttribute('href')).concat(JSON.parse(document.getElementById('rest')?.textContent || '[]')))];
  // (a target's numbers, as they lie on the card: half as fine as they are read)
  async function halves(rt) { const { width: w, height: h } = rt, was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); const got = readBack(renderer.getContext(), turn, w, h); renderer.setRenderTarget(was); const f = await got; if (!f) return null; const a = new Uint16Array(f.length), H = THREE.DataUtils.toHalfFloat; let t0 = performance.now(); for (let i = 0; i < f.length; i++) { a[i] = H(f[i]); if (i % 4096 === 0 && performance.now() - t0 > 3) { await turn(); t0 = performance.now(); } } return { w, h, a }; }
  const PICS = ['machine', 'rooms', 'out'], had = Promise.all(PICS.map((k) => S.get('mirror ' + k))).then((L) => (L.every(Boolean) && L.every((q) => q.sign === L[0].sign) ? { sign: L[0].sign, value: Object.fromEntries(PICS.map((k, i) => [k, L[i].value])) } : null)), beasts = S.get('flats');
  // (the crew's hair fitted to their heads and their arms to their seats, pi-nebula/kit/crew.js lib.memo: all of one visit in one record, used only while the kit's code is the same to the letter)
  const code = async () => { const L = files.map((f) => new URL(f, document.baseURI).href).filter((f) => /\/pi-nebula\/kit\/[\w-]+\.js$/.test(f)).sort(), all = await Promise.all(L.map((f) => fetch(f, { cache: 'force-cache' }).then((r) => r.arrayBuffer()).then((b) => crypto.subtle.digest('SHA-1', b)))); return all.map((b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')).join(' '); };
  const fits = off || !globalThis.crypto?.subtle ? null : (async () => { const [had, sign] = await Promise.all([S.get('fits'), code()]); return { sign, old: had?.sign === sign ? had.value : {}, now: {}, more: false }; })().catch(() => null);
  const memo = fits && { get: async (k) => { const F = await fits, v = F?.old[k]; if (v) F.now[k] = v; return v || null; }, put: (k, v) => fits.then((F) => { if (F) { F.now[k] = v; F.more = true; } }) };
  // (only of who has been met in this visit: so it never grows)
  if (fits) jobs.push(async () => { const F = await fits; if (F?.more) await S.put('fits', F.sign, F.now); });
  return {
    memo,
    mirrors: { had, sign: (fine) => signOf(files, LAB, sizes(/labs\/wormhole\/(light|models)\/(?!.*\.room$)/), sizes(KIT), fine, place), async keep(sign, made) { for (const k of PICS) { const q = await halves(made[k]); if (!q) return; await S.put('mirror ' + k, sign, q); await turn(); } } },
    flats: { had: beasts, later: (fn) => jobs.push(fn), sign: (names, cell) => signOf(files, BEASTS, sizes(/labs\/dino\/models\/.*\.glb$/), names.join(), cell), async keep(sign, rt, info) { const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); const got = readBack(renderer.getContext(), turn, rt.width, rt.height, false); renderer.setRenderTarget(was); const a = await got; if (a) await S.put('flats', sign, { a, info: [...info] }); } },
    // (programs(list, first): what a game was drawn by (shared/links.js), begun ahead the next time by start.js; written only when it is another list. first: a new game's, which wants more than one gone on with: only if there is none yet)
    async programs(list, first) { const had = await S.get('programs'); if (!list.length || (had && first)) return; const q = pack(list), m = markOf(q); if (had?.sign !== m) await S.put('programs', m, q); },
    later: (fn) => jobs.push(fn), async write() { while (jobs.length) try { await jobs.shift()(); await turn(); } catch (e) { console.warn('not kept', e); } },
  };
}
