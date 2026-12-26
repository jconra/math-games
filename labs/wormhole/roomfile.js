// ONE SAVED ROOM, OPENED (oneroom.js draws it; packroom.js wrote it, and says what is kept and how finely). Plain numbers, no three.js, so the
// tests read it too.
//   const room = await openRoom()      or unpackRoom(bytes, once unzipped)
//     -> { head: { eye, look, light, ... }, meshes: { solid: { n, index, at: { position: { array, s, norm }, ... } }, floor, ... }, env: { w, h, rgbe } }
export const MAGIC = 'WOR1', LIGHTLOG = { most: 24, k: 64, top: Math.log2(1 + 24 * 64) };       // (the steps the saved light is kept in: pi-nebula/kit/bakefile.js's)
// the seat it is saved from, in the plan: where the eyes of whoever sits there are, and what they look at (the middle of the big screen)
export const SEAT = { eye: [1.36, 1.22, -16.42], at: [-0.07, 1.86, -19.7] };
export const ZONES = ['conf', 'ceil:conf'];
// (the same room with nothing left out, for a page whose view leaves that seat: twice the size, so it is asked for once the first picture is up)
export const WHOLE = new URL('light/conf-whole.room', import.meta.url);
const DEC = Float32Array.from({ length: 256 }, (_, u) => (2 ** (u / 255 * LIGHTLOG.top) - 1) / LIGHTLOG.k);

// (from: where it lies, or a fetch of it begun already, by a page that wants it while this file itself is still coming)
export async function openRoom(from = new URL('light/conf.room', import.meta.url)) {
  const r = await (from instanceof Promise ? from : fetch(from)); if (!r.ok) throw new Error('the saved room is not there: ' + r.status); let b = new Uint8Array(await r.arrayBuffer());
  if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return unpackRoom(b);
}
export function unpackRoom(b) {
  if (new TextDecoder().decode(b.subarray(0, 4)) !== MAGIC) throw new Error('not a saved room');
  const hl = new DataView(b.buffer, b.byteOffset).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + hl))), D = b.subarray(8 + hl), meshes = {};
  const bytes = (off, n, to) => { let v = 0; for (let i = 0; i < n; i++) { v = (v + D[off + i]) & 255; to(i, v); } };
  const words = (off, n, to) => { let v = 0; for (let i = 0; i < n; i++) { const z = D[off + i] | (D[off + n + i] << 8); v = (v + ((z >>> 1) ^ -(z & 1))) & 65535; to(i, v); } };
  for (const [k, M] of Object.entries(head.meshes)) {
    const n = M.n, index = new Uint16Array(M.i), at = {}; let seen = 0; words(M.index, M.i, (i, v) => { index[i] = seen - v; if (!v) seen++; });
    for (const [name, E] of Object.entries(M.at)) {
      const s = E.s; let a;
      if (E.how === 'share') { a = new Float32Array(n); bytes(E.off[0], n, (i, v) => { a[i] = v / 255; }); }
      else if (E.how === 'light') { a = new Float32Array(n * 3); E.off.forEach((o, c) => bytes(o, n, (i, v) => { a[i * 3 + c] = DEC[v]; })); }
      else if (E.how === 'bytes') { a = new Uint8Array(n * s); E.off.forEach((o, c) => bytes(o, n, (i, v) => { a[i * s + c] = v; })); }
      else if (E.how === 'way') { a = new Int8Array(n * 4); E.off.forEach((o, c) => bytes(o, n, (i, v) => { a[i * 4 + c] = (v << 24) >> 24; })); }
      else { a = new Float32Array(n * s); E.off.forEach((o, c) => { const lo = E.lo[c], q = (E.hi[c] - lo) / 65535; words(o, n, (i, v) => { a[i * s + c] = lo + v * q; }); }); }
      at[name] = { array: a, s: E.how === 'way' ? 4 : s, norm: E.how === 'way' || !!E.norm };
    }
    meshes[k] = { n, index, at };
  }
  let env = null; if (head.env) { const { w, h, off } = head.env, rgbe = new Uint8Array(w * h * 4); off.forEach((o, c) => bytes(o, w * h, (i, v) => { rgbe[i * 4 + c] = v; })); env = { w, h, rgbe }; }
  return { head, meshes, env };
}
