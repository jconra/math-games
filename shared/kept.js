// WHAT WAS WORKED OUT ON THIS MACHINE ONCE, KEPT FOR THE NEXT VISIT, in the browser's own store (IndexedDB): numbers and pictures that take the page or the graphics card long to make and come out the
// same every time. Never needed: nothing kept, an old one, a full store or none at all, and the page makes the thing as it always did, and nothing is said.
//   const K = makeKept('mathozoic')             looked into at once. off: true: nothing is found and nothing kept; most: so long an answer is waited for (ms)
//   const got = K.get('mirrors')                -> promise of what was put there last, { sign, value }, or null
//   K.put('mirrors', sign, value) -> promise    in place of what was there: so one of each name and no more. value: plain things and typed arrays
//   signOf(lists, /which/, ...more) -> string   what a thing was made from: the page's own lists of its files with their ?v= numbers (whichever match), and whatever else it hangs on. Another sign: made anew
//   sizes(/which/) -> string                    the same for files that have no number: how large each is that has come so far
//   readBack(gl, frame, w, h, float) -> promise of the numbers in the target that is bound now, without the page standing still for them (four a dot)
// No three.js here.
const theStore = () => { try { return globalThis.indexedDB; } catch (e) { return null; } };          // (a browser told to keep nothing may throw at the very name)
export function makeKept(name, { off = false, idb = theStore(), most = 3000 } = {}) {
  const open = off || !idb ? Promise.resolve(null) : new Promise((go) => { try { const q = idb.open(name + '.kept', 1); q.onupgradeneeded = () => q.result.createObjectStore('things'); q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); go(q.result); }; q.onerror = q.onblocked = () => go(null); } catch (e) { go(null); } });
  const ask = async (how, fn) => { const db = await open; if (!db) return null; return new Promise((go) => { try { const t = db.transaction('things', how), q = fn(t.objectStore('things')); t.onabort = t.onerror = () => go(null); t.oncomplete = () => go(q.result ?? null); } catch (e) { go(null); } }); };
  // (a store that never answers, neither yes nor no, would hold the page for ever: after `most` milliseconds there is nothing)
  const soon = (p) => new Promise((go) => { const t = setTimeout(() => go(null), most); p.then((v) => { clearTimeout(t); go(v); }, () => { clearTimeout(t); go(null); }); });
  return { get: (id) => soon(ask('readonly', (s) => s.get(id))), put: (id, sign, value) => ask('readwrite', (s) => s.put({ sign, value }, id)) };
}
export const signOf = (lists, which, ...more) => [...lists.filter((f) => which.test(f)).sort(), ...more.map(String)].join(' ');
export const sizes = (which) => performance.getEntriesByType('resource').map((e) => [new URL(e.name), e.decodedBodySize]).filter(([u]) => which.test(u.pathname)).map(([u, n]) => u.pathname + u.search + ':' + n).sort().join(' ');
export async function readBack(gl, frame, w, h, float = true) {
  const b = gl.createBuffer(), out = float ? new Float32Array(w * h * 4) : new Uint8Array(w * h * 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, out.byteLength, gl.STREAM_READ); gl.readPixels(0, 0, w, h, gl.RGBA, float ? gl.FLOAT : gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED) { if (gl.isContextLost()) return null; await frame(); } gl.deleteSync(s);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(b); return out;
}
