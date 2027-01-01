// WHAT A WORKER MAKES FOR THE ISLAND WHILE THE PAGE SHOWS SOMETHING ELSE (asked for by ahead.js): the long sums of the loading that need no three.js, by
// the very functions the page would use itself, so what comes back is the same to the last bit. Each job loads only what it needs.
//   in  { id, job, what }        out { id, out } or { id, trouble }; whatever arrays are in `out` are handed over, not copied
let land = null;
const landOf = ({ name, clearing, ore }) => (land ||= (async () => {
  const [{ loadLand }, { inClearing }, { withSites }] = await Promise.all([import('../ecosystem-rt/island.js?v=34'), import('./clearing.js?v=2'), import('./ore.js?v=2')]), L = inClearing(await loadLand(name), clearing); return ore ? withSites(L) : L;
})());
const run = (steps) => { let r; do r = steps.next(); while (!r.done); return r.value; };
// (a photo's pixels, as groundTex.js reads them)
async function pixels(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ': ' + r.status); const img = await createImageBitmap(await r.blob()), g = new OffscreenCanvas(img.width, img.height).getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0); return { data: g.getImageData(0, 0, img.width, img.height).data, w: img.width };
}
const JOBS = {
  // the plants' pictures (labs/flora/lib/art.js), and one plant grown (growone.js)
  async atlas({ style, names, scale }) { const [{ atlasArt }, { packCells }] = await Promise.all([import('../flora/lib/art.js?v=1'), import('../flora/lib/cells.js?v=50')]), l = packCells(names, scale); return { atlas: atlasArt(style, l), atlas2: l.next ? atlasArt(style, l.next) : null }; },
  async bark({ style, how }) { return (await import('../flora/lib/art.js?v=1')).barkArt(style, how); },
  async grow(what) { return (await import('./growone.js?v=1')).growOne(what); },
  // where every plant stands (jungle.js)
  async jungle({ land, how }) { const [L, { plantJungle, handed }] = await Promise.all([landOf(land), import('./jungle.js?v=11')]); return { how: JSON.stringify(how), P: handed(plantJungle(L, how)) }; },
  // the pictures the water is drawn by (waterland.js), and the ground's tiles (groundPaint.js)
  async top({ land }) { const [L, { topSteps }, { forestCount }] = await Promise.all([landOf(land), import('./waterland.js?v=5'), import('./land.js?v=7')]); return run(topSteps(L, forestCount(L))); },
  async bed({ land }) { const [L, { depthSteps }] = await Promise.all([landOf(land), import('./waterland.js?v=5')]); return run(depthSteps(L)); },
  async ripples() { return run((await import('./waterland.js?v=5')).rippleSteps(256)); },
  async tiles({ base }) { const { tileSteps, PHOTOS } = await import('./groundPaint.js?v=2'); return run(tileSteps(await Promise.all(PHOTOS.map((f) => pixels(base + f + '.jpg'))))); },
  // (the picture every fire is drawn with, shared/fire/cracks.js)
  async cracks() { return { art: (await import('../../shared/fire/cracks.js?v=1')).crackArt() }; },
};
function buffersOf(v, out = new Set()) { if (ArrayBuffer.isView(v)) out.add(v.buffer); else if (v && typeof v === 'object') for (const k in v) buffersOf(v[k], out); return out; }
onmessage = async ({ data: { id, job, what } }) => {
  try { const out = await JOBS[job](what); postMessage({ id, out }, [...buffersOf(out)]); } catch (e) { postMessage({ id, trouble: String((e && e.message) || e) }); }
};
