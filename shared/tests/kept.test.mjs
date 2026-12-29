// What a page keeps for the next visit (shared/kept.js), and the graphics card's programs begun before anybody asks (shared/links.js), against a pretended store and a pretended card.
//   nice -n 10 node --test shared/tests/kept.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeKept, signOf } from '../kept.js';
import { makeLinks, pack, unpack, markOf } from '../links.js';

// (as much of IndexedDB as is used)
function store({ broken = false } = {}) {
  const had = new Map(), later = (fn) => setTimeout(fn, 0);
  return { had, open() { const q = {}; later(() => { if (broken) return q.onerror?.(); q.result = { createObjectStore() {}, close() {}, transaction() { const t = { objectStore: () => ({ get: (k) => ({ result: had.get(k) }), put: (v, k) => { had.set(k, structuredClone(v)); return { result: k }; } }) }; later(() => t.oncomplete()); return t; } }; q.onupgradeneeded?.(); q.onsuccess(); }); return q; } };
}
test('kept: what was put there comes back with its sign; one of each name; a store that will not open, none at all, or off: nothing, and no trouble', async () => {
  const idb = store(), K = makeKept('t', { idb }); assert.equal(await K.get('a'), null);
  await K.put('a', 's1', { n: new Float32Array([1, 2.5]) }); await K.put('a', 's2', { n: new Float32Array([3]) }); const q = await K.get('a'); assert.equal(q.sign, 's2'); assert.deepEqual([...q.value.n], [3]); assert.equal(idb.had.size, 1);
  for (const o of [{ idb: store({ broken: true }) }, { idb: null }, { idb, off: true }]) { const N = makeKept('t', o); assert.equal(await N.get('a'), null); await N.put('a', 'x', 1); } assert.equal((await K.get('a')).sign, 's2');
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, get() { throw new Error('not allowed'); } }); try { assert.equal(await makeKept('t').get('a'), null, 'a browser that keeps nothing at all'); } finally { delete globalThis.indexedDB; }
});
test('kept: a store that never answers is not waited for', async () => { const K = makeKept('t', { idb: { open: () => ({}) }, most: 20 }); assert.equal(await K.get('a'), null); });
test('kept: a sign is another one when a file it hangs on has another number, and the same when one it does not hang on has', () => {
  const f = ['labs/a.js?v=1', 'labs/b.js?v=4', 'src/c.js?v=9'], s = signOf(f, /labs/, 5); assert.equal(s, signOf([f[1], f[0], 'src/c.js?v=10'], /labs/, 5)); assert.notEqual(s, signOf([f[0], 'labs/b.js?v=5'], /labs/, 5)); assert.notEqual(s, signOf(f, /labs/, 6));
});

// (a card that tells what it was given. Any question that is answered only when all before it is done is counted: slow)
function card() {
  const C = { made: [], slow: 0, used: null, shaders: 0, let: 0 };
  Object.assign(C, { gl: { VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, LINK_STATUS: 3, canvas: null, flush() {}, getExtension: (n) => (n === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: 9 } : null),
    createShader: (k) => ({ k }), shaderSource(s, t) { s.t = t; }, compileShader(s) { assert.ok(s.t, 'nothing to compile'); s.done = s.t; C.shaders++; }, deleteShader() {}, getShaderInfoLog: (s) => (s.done ? 'ok' : 'not compiled'), getShaderParameter: (s) => !!s.done, getShaderSource: (s) => s.t,
    createProgram: () => ({ real: true, s: [], b: [] }), attachShader(p, s) { assert.ok(p.real); p.s.push(s); }, bindAttribLocation(p, i, n) { assert.ok(p.real); p.b.push([i, n]); }, linkProgram(p) { assert.ok(p.real); assert.ok(p.s.every((s) => s.done), 'linked before it was compiled'); p.text = p.s.map((s) => s.done).sort().join(); C.made.push(p); }, deleteProgram(p) { if (p) { assert.ok(p.real); C.let++; } },
    isProgram: (p) => { C.slow++; return !!p?.real; }, useProgram(p) { assert.ok(p === null || p.real); C.used = p; }, getProgramParameter: (p, k) => { assert.ok(p.real); if (k !== 9) C.slow++; return true; }, getProgramInfoLog: (p) => p.text, getUniformLocation: (p, n) => ({ p, n }) } }); return C;
}
const ask = (gl, v, f, b = [[0, 'position']]) => { const p = gl.createProgram(), s = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([k, t]) => { const q = gl.createShader(k); gl.shaderSource(q, t); gl.compileShader(q); gl.attachShader(p, q); return q; }); for (const [i, n] of b) gl.bindAttribLocation(p, i, n); gl.linkProgram(p); s.forEach((q) => gl.deleteShader(q)); return p; };
const turn = () => new Promise((go) => setTimeout(go, 0));

test('links: a program asked for by the very same text is the one made ahead, once each; any other text is made as ever', async () => {
  const C = card(), gl = C.gl, L = makeLinks(gl), had = [{ v: 'va', f: 'fa', b: [[0, 'position']] }, { v: 'vb', f: 'fb', b: [] }]; await L.ahead(had, turn, 1); assert.equal(C.made.length, 2); assert.equal(C.slow, 0, 'nothing is asked that the page would stand still for');
  const a = ask(gl, 'va', 'fa'); assert.equal(C.made.length, 2); gl.useProgram(a); assert.equal(C.used, C.made[0]); assert.equal(gl.getUniformLocation(a, 'x').p, C.made[0]); assert.equal(C.shaders, 4, 'its texts are not worked on a second time');
  const a2 = ask(gl, 'va', 'fa'); gl.useProgram(a2); assert.equal(C.made.length, 3); assert.equal(C.used, C.made[2], 'two that ask are never given one and the same'); ask(gl, 'vb', 'fb', [[0, 'position']]); ask(gl, 'va', 'fa '); assert.equal(C.made.length, 5); assert.deepEqual(L.stats, { ahead: 2, taken: 1, made: 3 }); assert.equal(L.same, false);
  gl.useProgram(null); assert.equal(C.used, null); const C2 = card(), L2 = makeLinks(C2.gl); assert.equal(L2.same, false); await L2.ahead(had, turn); ask(C2.gl, 'va', 'fa'); assert.equal(L2.same, false); ask(C2.gl, 'vb', 'fb', []); assert.equal(L2.same, true);
});
test('links: the list of a visit is what was asked for; what nobody asked for is let go; afterwards it all goes on as before', async () => {
  const C = card(), gl = C.gl, L = makeLinks(gl); await L.ahead([{ v: 'old', f: 'old', b: [] }], turn); ask(gl, 'v', 'f1'); ask(gl, 'v', 'f2'); const list = L.stop(); assert.equal(C.let, 1); assert.deepEqual(list.map((q) => q.f), ['f1', 'f2']); assert.deepEqual(list[0].b, [[0, 'position']]);
  const p = ask(gl, 'v', 'f3'); gl.useProgram(p); assert.equal(C.used.text, 'f3,v'); gl.deleteProgram(p); assert.equal(C.let, 2); assert.equal(L.stop().length, 0);
});
test('links: what a program or a shader is asked, or has done to it, before its link is answered as without all this', () => {
  const C = card(), gl = C.gl; makeLinks(gl); const s = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(s, 'x'); gl.compileShader(s); assert.equal(gl.getShaderInfoLog(s), 'ok'); assert.equal(gl.getShaderSource(s), 'x'); const p = gl.createProgram(); assert.equal(gl.isProgram(p), false); gl.useProgram(p); gl.attachShader(p, s); gl.bindAttribLocation(p, 1, 'n'); gl.linkProgram(p); assert.equal(C.made[0].text, 'x'); assert.deepEqual(C.made[0].b, [[1, 'n']]);
});
test('links: a list is kept with each text in it once, comes back the same, and another list has another mark', async () => {
  const list = [{ v: 'v', f: 'f1', b: [] }, { v: 'v', f: 'f2', b: [[0, 'p']] }], q = pack(list); assert.equal(q.texts.length, 3); assert.deepEqual(unpack(structuredClone(q)), list); const M = await markOf(q); let turns = 0; assert.equal(M, await markOf(pack(unpack(q)), async () => { turns++; })); assert.equal(turns, 0); assert.notEqual(M, await markOf(pack(list.slice(0, 1)))); assert.notEqual(M, await markOf(pack([list[0], { ...list[1], b: [] }])));
  const long = pack([{ v: 'x'.repeat(5e5), f: 'y'.repeat(5e5), b: [] }]); assert.equal(await markOf(long), await markOf(long, async () => { turns++; })); assert.equal(turns, 2);
});
