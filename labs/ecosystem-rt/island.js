// THE ISLAND'S LAND FILE, fetched: the real-time lab runs on the island helper's bake (labs/ecosystem-rt/lands/, the format in
// ~/pw/space-math/ISLAND_BAKE.md; the Erosion Lab's landfile.js is its reader). In a page or a worker it is fetched from lands/;
// in Node (the batch runner, the tests) it is read from a folder. Read once and kept: every run on the same island shares it.
// Round two: the packed file (`<name>.land.gz`, about 5 MB against 13) is read first where there is one, unpacked here with the
// browser's own DecompressionStream (Node's zlib headless), so the reader gets the same bytes either way; else the plain `.land`.
import { readLand } from '../erosion/landfile.js';
const kept = new Map();
const isGz = (u8) => u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b;
async function gunzip(buf) {
  if (typeof DecompressionStream !== 'undefined') return await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const zlib = await import('node:zlib'); const b = zlib.gunzipSync(new Uint8Array(buf)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
}
export async function loadLand(name, dir = null) {
  if (!name || name === 'lab') return null;
  if (kept.has(name)) return kept.get(name);
  let buf;
  if (dir) {
    const fs = await import('node:fs'), base = dir.replace(/\/$/, '') + '/' + name, f = fs.existsSync(base + '.land.gz') ? base + '.land.gz' : base + '.land';
    const b = fs.readFileSync(f); buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  } else {
    let r = await fetch(new URL('./lands/' + name + '.land.gz', import.meta.url));
    if (!r.ok) r = await fetch(new URL('./lands/' + name + '.land', import.meta.url));
    if (!r.ok) throw new Error('no land file ' + name + ' (' + r.status + ')');
    buf = await r.arrayBuffer();
  }
  // (packed or not is told by the file's first two bytes, whatever its name or the server says)
  if (isGz(new Uint8Array(buf, 0, 2))) buf = await gunzip(buf);
  const L = readLand(buf); kept.set(name, L); return L;
}
