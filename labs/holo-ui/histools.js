// THE GAME'S MAKER'S OWN TOOLS IN THE HAND: his models (stone pick, iron pick, iron hatchet, stone spear, bow, arrow, bolt-action rifle, gauss gun) as one light file of shapes and one sheet of
// pictures (models/, about 550 KB for all of them; tools/histools.mjs made them, and says how they lie). Nothing is asked for till a page says so.
//   askHis()             they are sent for, once -> when they are there. A page that never asks, or a line that breaks, has the tools made in code (items.js HELD)
//   hisTool(id)          his model at its true size, in the frame it is held in (swing.js TOOLS), wearing the lab's one material (items.js solidMaterial: `his` in CELL); null until it is there
//   hisPiece(id, i)      one part of a thing as it is put together by hand, in the order of its recipe's units (things.js PIECES), metres, or null: the stone pick is his model taken to pieces; the spear is made of
//                        his: his stone spear is short and stout, so it has a second of his sticks under the first, and his binding again where the two meet
//   whenHis(f)           f() as they come
import * as THREE from 'three';
import { CELL, hisSheet } from './items.js?v=5';
import { TOOLS } from './swing.js?v=1';

const read = {}, made = {}, waiting = []; let asked = null;
// (which are held as he made them: the spear in the hand is the one you made, its head his)
const HELD = new Set(['pick', 'ironpick', 'ironaxe', 'bow', 'arrow', 'rifle', 'gauss']);
// (which part of his model each piece is; for the spear also how large, metres for one of its units, how far along it is moved, and how far turned about it)
const SP = 1.05, UP = 0.425, PIECE = { pick: [[0], [1], [2], [3], [4]], spear: [[0, SP, UP, 0], [1, SP, UP, 0], [1, SP, UP - 0.56, 3.1], [3, SP, UP, 0], [3, SP, -0.151, 2.2], [3, SP, -0.283, 4.2]] };
export const whenHis = (f) => { if (!asked || !asked.done) waiting.push(f); };
export const hisTool = (id) => (!read[id] ? null : HELD.has(id) ? shape(id, null) : PIECE[id] ? whole(id) : null);
export const hisPiece = (id, i) => { const q = read[id] && PIECE[id] && PIECE[id][i]; return q ? shape(id, ...q) : null; };
// (all its pieces in one: what the hand holds is the very thing it made)
function whole(id) {
  const key = id + '/all'; if (made[key]) return made[key]; const L = PIECE[id].map((q) => shape(id, ...q)), g = new THREE.BufferGeometry(), n = L.reduce((a, q) => a + q.attributes.position.count, 0); for (const k in L[0].attributes) { const z = L[0].attributes[k].itemSize, out = new Float32Array(n * z); let o = 0; for (const q of L) { out.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(out, z)); }
  const I = []; let o = 0; for (const q of L) { for (const i of q.index.array) I.push(i + o); o += q.attributes.position.count; } g.setIndex(I); return (made[key] = g);
}
function shape(id, i, k = TOOLS[id].k, along = 0, about = 0) {
  const key = [id, i, along].join('/'); if (made[key]) return made[key]; const m = read[id], T = TOOLS[id], c = Math.cos(about), sn = Math.sin(about), g = new THREE.BufferGeometry(), P = new Float32Array(m.n * 3), N = new Float32Array(m.n * 3), U = new Float32Array(m.n * 2);
  for (let v = 0; v < m.n; v++) { let [x, y, z] = [m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]].map((q) => q / 16384), [a, b, c2] = [m.q[v * 3], m.q[v * 3 + 1], m.q[v * 3 + 2]].map((q) => q / 127); if (T.turned) { [x, y] = [y, -x]; [a, b] = [b, -a]; } if (about) { [x, z] = [x * c + z * sn, z * c - x * sn]; [a, c2] = [a * c + c2 * sn, c2 * c - a * sn]; } P.set([x * k, y * k + along, z * k], v * 3); N.set([a, b, c2], v * 3); U[v * 2] = m.u[v * 2] / 65535; U[v * 2 + 1] = m.u[v * 2 + 1] / 65535; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('aCell', new THREE.BufferAttribute(new Float32Array(m.n).fill(CELL.his), 1));
  let I = m.i; if (i != null) { I = []; for (let t = 0; t < m.t; t++) if (m.part[t] === i) I.push(m.i[t * 3], m.i[t * 3 + 1], m.i[t * 3 + 2]); I = Uint16Array.from(I); } g.setIndex(new THREE.BufferAttribute(I, 1)); return (made[key] = g);
}
export function askHis() {
  if (asked) return asked; const at = (f) => new URL(f, import.meta.url).href, get = async () => {
    const [bin, tex] = await Promise.all([fetch(at('./models/histools.bin?v=1')).then((r) => { if (!r.ok) throw new Error('histools.bin ' + r.status); return r.arrayBuffer(); }), new THREE.TextureLoader().loadAsync(at('./models/histools.jpg?v=1'))]);
    tex.flipY = false; tex.anisotropy = 4; tex.colorSpace = THREE.NoColorSpace; hisSheet(tex);
    const n = new DataView(bin).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n))), up = (v) => v + (4 - v % 4) % 4; for (const id in head) { const h = head[id]; let o = 4 + n + h.at; const p = new Int16Array(bin, o, h.n * 3); o = up(o + h.n * 6); const q = new Int8Array(bin, o, h.n * 3); o = up(o + h.n * 3); const u = new Uint16Array(bin, o, h.n * 2); o += h.n * 4; const i = new Uint16Array(bin, o, h.t * 3); o = up(o + h.t * 6); read[id] = { n: h.n, t: h.t, p, q, u, i, part: new Uint8Array(bin, o, h.t) }; }
    asked.done = true; for (const f of waiting.splice(0)) f();
  }; asked = get().catch((e) => { console.warn('the tools in the hand stay as they are made in code:', e.message || e); }); return asked;
}
