// THE ISLAND'S LAND FILE, fetched: the real-time lab runs on the island helper's bake (labs/ecosystem-rt/lands/, the format in
// ~/pw/space-math/ISLAND_BAKE.md; the Erosion Lab's landfile.js is its reader). In a page or a worker it is fetched from lands/;
// in Node (the batch runner, the tests) it is read from a folder. Read once and kept: every run on the same island shares it.
import { readLand } from '../erosion/landfile.js';
const kept = new Map();
export async function loadLand(name, dir = null) {
  if (!name || name === 'lab') return null;
  if (kept.has(name)) return kept.get(name);
  let buf;
  if (dir) { const fs = await import('node:fs'); const b = fs.readFileSync(dir.replace(/\/$/, '') + '/' + name + '.land'); buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }
  else { const r = await fetch(new URL('./lands/' + name + '.land', import.meta.url)); if (!r.ok) throw new Error('no land file ' + name + ' (' + r.status + ')'); buf = await r.arrayBuffer(); }
  const L = readLand(buf); kept.set(name, L); return L;
}
