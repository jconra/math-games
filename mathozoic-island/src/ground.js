// WHAT LIES ABOUT ON THE GROUND because you put it down (the inventory's Drop): each kind in a small heap, as in the Hologram UI Lab, wearing the
// same sheet as what you carry. It stays where it is, is in the save, and is picked up again up the beam.
//   const G = makeGround({ scene, heightAt, take, changed })   heightAt(x, z): the floor there; take: carry.js take
//   G.put(id, n, x, z)      onto the heap of its kind if one is near       G.list: [{ id, n, x, z, turn }]
//   G.near(x, z)            the heap within reach, or null; G.lift(p): it is picked up, as much as fits
//   G.less(p, n)            so many of it are gone, taken by somebody else (your partner: jobs.js)
import * as THREE from 'three';
import { modelOf, logModel, solidMaterial } from '../../labs/holo-ui/items.js?v=6';
import { lieOf, lieMaterial, LIES } from './lie.js?v=7';

const SIZE = { stone: 0.34, ore: 0.34, berries: 0.22, fig: 0.2, fibre: 0.4, spear: 1.6, axe: 0.7, ironaxe: 0.7, skin: 0.42, hide: 0.7, rope: 0.42, net: 0.46,
  rock: 0.52, copperore: 0.34, sulfur: 0.3, iron: 0.42, copper: 0.42, board: 0.95, round: 0.1, pick: 0.68, ironpick: 0.72, machete: 0.66, bow: 1.12, arrow: 0.7, dart: 0.7, rifle: 1.12, gauss: 0.98, meat: 0.36, fish: 0.46, bone: 0.46, bonehelmet: 0.46, bonechest: 0.62, bonebracers: 0.42, bonekilt: 0.66 }, FLAT = ['spear', 'hide', 'axe', 'ironaxe', 'pick', 'ironpick', 'machete', 'bow', 'arrow', 'rifle', 'gauss', 'board'], REACH = 1.5;          // (stones, sticks and vines lie as the island's own loose ones do: lie.js)
export function makeGround({ scene, heightAt, take, changed = () => {} }) {
  const list = [], group = new THREE.Group(); let LOG = null; group.name = 'put down'; scene.add(group);
  function build(p) {
    if (p.group) group.remove(p.group); const g = p.group = new THREE.Group(), n = Math.min(p.id === 'wood' ? 7 : 5, p.n), m = solidMaterial(), one = (geo) => { const q = new THREE.Mesh(geo, m); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
    // (logs side by side, the next row on the first)
    if (p.id === 'wood') { LOG ||= logModel(0.95, 0.105, 71); for (let k = 0, row = 0; k < n; row++) { const c = Math.min(n - k, (n > 3 ? 4 : 3) - row); for (let i = 0; i < c; i++, k++) { const q = one(LOG); q.rotation.set(Math.PI / 2, k * 1.3, 0); q.position.set((i - (c - 1) / 2) * 0.22, 0.1 + row * 0.18, (k % 3) * 0.03); } } }
    else if (LIES[p.id]) for (let k = 0; k < n; k++) { const L = lieOf(p.id, k + Math.round(p.turn * 7), k, p, heightAt), q = one(L.geo); q.material = lieMaterial(); q.position.set(...L.at); q.quaternion.set(...L.q); q.scale.setScalar(L.size); }
    else for (let k = 0; k < n; k++) { const q = one(modelOf(p.id)), s = SIZE[p.id] || 0.4, a = k * 2.4, flat = FLAT.includes(p.id); q.scale.setScalar(s); q.position.set(k ? Math.cos(a) * s * 0.8 : 0, s * (flat ? 0.07 : 0.34), k ? Math.sin(a) * s * 0.8 : 0); if (flat) q.rotation.set(-Math.PI / 2, 0, a); else q.rotation.y = a; }
    p.y = heightAt(p.x, p.z); g.position.set(p.x, p.y, p.z); g.rotation.y = LIES[p.id] ? 0 : p.turn; group.add(g);
  }
  const G = {
    list, group,
    put(id, n, x, z, turn = Math.random() * 3) { const was = list.find((p) => p.id === id && !p.going && Math.hypot(p.x - x, p.z - z) < 0.9); if (was) { was.n += n; build(was); return was; } const p = { id, n, x, z, turn }; build(p); list.push(p); return p; },
    near(x, z) { let best = null, d = REACH; for (const p of list) { const q = Math.hypot(p.x - x, p.z - z); if (!p.going && q < d) { d = q; best = p; } } return best; },
    lift(p) {
      const kids = p.group.children.slice(), h = 0.12 + 0.03 * kids.length, all = { onRun: (u) => { if (p.n <= 0) kids.forEach((k, i) => { k.visible = i < kids.length * (1 - u) && u < 1; }); }, done: () => { if (p.n <= 0) { group.remove(p.group); const i = list.indexOf(p); if (i >= 0) list.splice(i, 1); } else { p.going = false; build(p); } } };
      p.going = true; const { took } = take(p.id, p.n, { along: [[p.x, p.y + h + 0.2, p.z], [p.x, p.y + 0.08, p.z]] }, { spread: p.id === 'wood' ? [0.7, 0.3, 0.7] : [0.4, 0.2, 0.4], ...all }); p.n -= took; if (!took) p.going = false; else changed(); return took;
    },
    less(p, n) { p.n -= n; if (p.n > 0) { build(p); return; } p.n = 0; group.remove(p.group); const i = list.indexOf(p); if (i >= 0) list.splice(i, 1); },
    // (the land is drawn finer near you than far off: a heap near you is kept on it as it is drawn)
    // (fresh: put down this moment, and you have not stepped away from it yet. Whatever else stands there comes before it: gather.js)
    update(me) { for (const p of list) if (p.fresh && Math.hypot(p.x - me.pos.x, p.z - me.pos.z) > 2.2) p.fresh = false; for (const p of list) if (Math.abs(p.x - me.pos.x) + Math.abs(p.z - me.pos.z) < 40) { const y = heightAt(p.x, p.z); if (Math.abs(y - p.y) > 0.01) { p.y = y; p.group.position.y = y; } } },
    plain: () => list.filter((p) => p.n > 0).map((p) => ({ id: p.id, n: p.n, x: +p.x.toFixed(2), z: +p.z.toFixed(2), turn: +p.turn.toFixed(2) })),
  };
  return G;
}
