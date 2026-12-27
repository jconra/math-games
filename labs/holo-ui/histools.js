// THE GAME'S MAKER'S OWN TOOLS IN THE HAND: his models (stone pick, iron pick, iron hatchet, stone spear, bow, arrow, bolt-action rifle, gauss gun) as one light file of shapes and one sheet of
// pictures (models/, about 550 KB for all of them; tools/histools.mjs made them, and says how they lie). Nothing is asked for till a page says so.
//   askHis()             they are sent for, once -> when they are there. A page that never asks, or a line that breaks, has the tools made in code (items.js HELD)
//   hisTool(id)          his model at its true size, in the frame it is held in (swing.js TOOLS), wearing the lab's one material (items.js solidMaterial: `his` in CELL); null until it is there
//   hisPart(id, i)       one part of it (the stone pick: 0 and 1 the arms of the head, 2 the stick, 3 and 4 the bindings; the spear: 0 the head, 3 its binding), or null
//   whenHis(f)           f() as they come
import * as THREE from 'three';
import { CELL, hisSheet } from './items.js?v=4';
import { TOOLS } from './swing.js?v=1';

const read = {}, made = {}, waiting = []; let asked = null;
// (which are held as he made them: the spear in the hand is the one you made, its head his)
const HELD = new Set(['pick', 'ironpick', 'ironaxe', 'bow', 'arrow', 'rifle', 'gauss']);
export const whenHis = (f) => { if (!asked || !asked.done) waiting.push(f); };
export const hisTool = (id) => (HELD.has(id) && read[id] ? shape(id, null) : null), hisPart = (id, i) => (read[id] ? shape(id, i) : null);
function shape(id, i) {
  const key = id + '/' + i; if (made[key]) return made[key]; const m = read[id], T = TOOLS[id], k = T.k, g = new THREE.BufferGeometry(), P = new Float32Array(m.n * 3), N = new Float32Array(m.n * 3), U = new Float32Array(m.n * 2);
  for (let v = 0; v < m.n; v++) { let [x, y, z] = [m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]].map((q) => q / 16384), [a, b, c] = [m.q[v * 3], m.q[v * 3 + 1], m.q[v * 3 + 2]].map((q) => q / 127); if (T.turned) { [x, y] = [y, -x]; [a, b] = [b, -a]; } P.set([x * k, y * k, z * k], v * 3); N.set([a, b, c], v * 3); U[v * 2] = m.u[v * 2] / 65535; U[v * 2 + 1] = m.u[v * 2 + 1] / 65535; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('aCell', new THREE.BufferAttribute(new Float32Array(m.n).fill(CELL.his), 1));
  let I = m.i; if (i != null) { I = []; for (let t = 0; t < m.t; t++) if (m.part[t] === i) I.push(m.i[t * 3], m.i[t * 3 + 1], m.i[t * 3 + 2]); I = Uint16Array.from(I); } g.setIndex(new THREE.BufferAttribute(I, 1)); return (made[key] = g);
}
export function askHis() {
  if (asked) return asked; const at = (f) => new URL('./models/' + f, import.meta.url).href, get = async () => {
    const [bin, tex] = await Promise.all([fetch(at('histools.bin?v=1')).then((r) => { if (!r.ok) throw new Error('histools.bin ' + r.status); return r.arrayBuffer(); }), new THREE.TextureLoader().loadAsync(at('histools.jpg?v=1'))]);
    tex.flipY = false; tex.anisotropy = 4; tex.colorSpace = THREE.NoColorSpace; hisSheet(tex);
    const n = new DataView(bin).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n))), up = (v) => v + (4 - v % 4) % 4; for (const id in head) { const h = head[id]; let o = 4 + n + h.at; const p = new Int16Array(bin, o, h.n * 3); o = up(o + h.n * 6); const q = new Int8Array(bin, o, h.n * 3); o = up(o + h.n * 3); const u = new Uint16Array(bin, o, h.n * 2); o += h.n * 4; const i = new Uint16Array(bin, o, h.t * 3); o = up(o + h.t * 6); read[id] = { n: h.n, t: h.t, p, q, u, i, part: new Uint8Array(bin, o, h.t) }; }
    asked.done = true; for (const f of waiting.splice(0)) f();
  }; asked = get().catch((e) => { console.warn('the tools in the hand stay as they are made in code:', e.message || e); }); return asked;
}
