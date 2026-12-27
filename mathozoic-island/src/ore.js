// DIGGING ORE (Mathozoic Island): at a seam in the rock (the island's: labs/dino/ore.js where, orework.js how it looks) the sign says "Dig iron". The question, the walk to the end of the seam that is being worked, the pick's own
// blow and your partner are gather.js's, as at a boulder; here is what a blow does to the rock, the lumps that come out of the seam and lie before it a moment and go up the beam, and what is known of the places.
//   systems.js has it as `ore`:  O.sites() what there is and how much is left;  O.found: the ids of the places you have come near;  saved: those, and the lumps still in the air or lying before the seam (what is dug is the island's own to keep: isle.saved().ore)
import * as THREE from 'three';
import { modelOf, solidMaterial } from '../../labs/holo-ui/items.js?v=5';
import { bestTool } from '../../labs/holo-ui/logic.js?v=7';
import { ORE_RULES as R, askedOf } from './rules_ore.js?v=2';
import { hop, HOP } from './hop.js?v=1';

const COLOUR = { iron: [[0.42, 0.2, 0.12], [0.3, 0.15, 0.1]], copper: [[0.32, 0.5, 0.42], [0.45, 0.45, 0.42]], sulfur: [[0.75, 0.68, 0.35], [0.4, 0.38, 0.33]] }, SIZE = { ore: 0.2, copperore: 0.2, sulfur: 0.17 };

export async function make(G) {
  const { scene, isle, carry, gather, sounds, me, partner, floor } = G, group = new THREE.Group(), loose = [], found = new Set(Array.isArray(G.had?.found) ? G.had.found : []); group.name = 'ore lumps'; scene.add(group); const V = new THREE.Vector3(); let looked = 0;
  const bits = () => isle.felled?.bits, tool = () => bestTool(carry.inv, 'pick') || 'pick';
  // what gather.js is handed of a place near you: its working end, as something to stand before
  const thing = (s) => { const id = s.gives; return { kind: 'site', id: s.id, x: s.x, z: s.z, r: Math.max(0.6, s.face(s.heading, s.y) - 0.05), heading: s.heading + Math.PI / 2, half: 0.7, high: 1.3, height: 1.3, hold: true, word: 'Dig ' + R.name[s.ore], gives: id, looks: s.heading, seam: s.y, face: s.face, site: s, asks: (q) => askedOf(q, R.name[s.ore]), blow: (e, k) => blow(s, e, k), dug: (j) => dug(s, j) }; };
  // (the point goes in: a crack of stone, dust, chips of the rock and of the ore)
  function blow(s, e, k) {
    const [a, b] = COLOUR[s.ore], out = [Math.sin(s.heading), Math.cos(s.heading)]; sounds.play('dig', { at: e }); const p = [e.x + out[0] * 0.06, e.y, e.z + out[1] * 0.06], ground = floor(e.x, e.z);
    bits()?.puff({ at: p, r: 0.12, n: 3, colour: a.map((v) => v * 0.6 + 0.25), chips: 9, chip: a, ground, push: 0.45 }); bits()?.puff({ at: p, r: 0.1, n: 0, chips: 7, chip: b, ground, push: 0.4 });
  }
  // (the last blow: so many pieces out of the seam at once, down before it, and up the light once they lie; what does not fit stays there as a heap)
  function dug(s, j) {
    const n = isle.dig(s.id, R.each[tool()] || R.each.pick); if (!n) return; const id = s.gives, T = j.T, from = [T.x + Math.sin(T.side) * T.radius, T.high, T.z + Math.cos(T.side) * T.radius], places = []; sounds.play('ore loose', { at: V.set(...from).clone() });
    bits()?.puff({ at: from, r: 0.22, n: 8, colour: COLOUR[s.ore][0].map((v) => v * 0.6 + 0.25), chips: 12, chip: COLOUR[s.ore][0], ground: floor(from[0], from[2]), push: 0.6 });
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(modelOf(id), solidMaterial()); m.castShadow = m.receiveShadow = true; m.scale.setScalar(0.001); group.add(m); const L = hop({ from, out: s.heading, i, n, size: SIZE[id], floor, boots: [me.pos, partner.pos] }); L.m = m; L.id = id; loose.push(L); places.push(L); }
    const h = { id, n, places, t: 0, sent: false, x: from[0] + Math.sin(s.heading) * 0.5, z: from[2] + Math.cos(s.heading) * 0.5 }; heaps.push(h); G.saved();
  }
  const heaps = [];
  // (out of the seam and not yet up the light as the page was shut: they lie before it when it is opened again. From then on they are the ground's to keep: carry.ground.plain)
  for (const q of Array.isArray(G.had?.lying) ? G.had.lying : []) if (q.n > 0 && SIZE[q.id]) carry.ground.put(q.id, q.n, q.x, q.z);
  function step(dt) {
    for (const L of loose) { L.step(dt); L.m.position.set(L.x, L.y, L.z); L.m.rotation.set(...L.turn); const k = Math.min(1, L.t / 0.09) * (L.gone > 0 ? Math.max(0, 1 - (L.gone += dt) / 0.22) : 1); L.m.scale.setScalar(Math.max(0.001, L.size * k)); if (L.gone > 0.22) { group.remove(L.m); L.over = true; } }
    for (let i = loose.length; i--;) if (loose[i].over) loose.splice(i, 1);
    for (let i = heaps.length; i--;) {
      const h = heaps[i]; h.t += dt; if (h.sent || h.t < HOP.lie) continue; h.sent = true; const k = Math.min(h.n, carry.fits(h.id, h.n)), at = h.places.slice(0, k), left = h.places.slice(k);
      // (each is gone from the ground as its light lifts out of it)
      if (k) carry.take(h.id, k, at, { spread: [0.05, 0.05, 0.05], onRun: (u) => { for (let q = 0; q < at.length; q++) if (!at[q].gone && u * at.length >= q + 0.15) at[q].gone = 0.001; }, done: () => { for (const L of at) L.gone ||= 0.001; } }); else carry.full?.();
      if (left.length) { const L = left[0]; carry.ground.put(h.id, left.length, L.x, L.z); for (const q of left) q.gone ||= 0.001; } heaps.splice(i, 1); G.saved();
    }
    // (a place you have come near is one you know, and it is on the map from then on, till there is nothing left in it)
    if ((looked -= dt) <= 0) { looked = 0.5; for (const s of isle.near(me.pos.x, me.pos.z, R.found).sites || []) if (!found.has(s.id)) { found.add(s.id); mark(s.id, false); G.saved(); if (Math.hypot(partner.pos.x - me.pos.x, partner.pos.z - me.pos.z) < 15) sounds.say?.('look at that', { at: partner.pos }); } for (const id of found) mark(id, true); }
  }
  const marked = new Set(); function mark(id, quiet) { const M = carry.map; if (!M?.mark) return; const s = isle.site(id); if (!s || (s.left > 0) === marked.has(id)) return; if (s.left > 0) { marked.add(id); M.mark(id, { x: s.x + Math.sin(s.heading) * 2, z: s.z + Math.cos(s.heading) * 2, kind: 'ore', name: R.name[s.ore].replace(/^./, (c) => c.toUpperCase()) + (s.ore === 'sulfur' ? '' : ' ore'), quiet }); } else { marked.delete(id); M.unmark(id); } }
  gather.more.push({ here(p, out) { for (const s of isle.near(p.x, p.z, 3.4).sites || []) if (s.left > 0 && !G.of?.miner?.at?.(s.id)) out.push(thing(s)); }, before: () => null, mate: () => null, update() {}, busy: false });
  return { step, sites: () => isle.sites, found, plain: () => ({ found: [...found], ...(heaps.length ? { lying: heaps.map((h) => ({ id: h.id, n: h.n, x: h.x, z: h.z })) } : {}) }), loose };
}
