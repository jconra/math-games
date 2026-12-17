// TREATS LYING ON THE GROUND (PETS 6: way A, "Treats lying about ... You pick up treats near the ship, it comes closer
// with each one"). Made here in code, nothing bought: a dog's biscuit in the shape of a bone, or a small fish for a cat,
// each lying on the ground a little turned, a faint ring of light round it so it is easy to see in the grass. Picked up
// the way other things in the game are used: walked up to, the game's prompt (the job prompt's look, src/jobs/jobs.css
// .pnj-prompt) with its name, E on a keyboard, a tap of its button on a phone, a click on the treat itself with a mouse
// (src/usable.js).
//
//   const T = makeTreats({ scene, spots: [[x, y, z], ...], kind: 'dog' | 'cat', usable, seed })
//   T.update(dt, player)    player: the crew member on foot (src/player.js; null when not): the prompt for the nearest
//                           in reach; a treat picked up shrinks away
//   T.left, T.taken         how many still lie there, how many have been picked up;  T.onTake = (i) => {}
//   T.take(i)               (the rigs) picked up now;  T.list [{ x, y, z, taken }];  T.dispose()
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// how near (m, along the ground) the player's feet must be to pick one up; how big each is drawn (1: life size, a
// little bigger to be seen); its ring of light (m) and how quickly a picked one shrinks away (s)
export const TREAT = { reach: 1.4, size: 1.35, ring: [0.16, 0.22], gone: 0.35 };

// A DOG'S BISCUIT, A BONE: a flat bar with two round knobs at each end (12 cm long, as a big biscuit is)
export function biscuitGeometry() {
  const parts = [];
  const bar = new THREE.CylinderGeometry(0.018, 0.018, 0.085, 12, 1); bar.rotateZ(Math.PI / 2); bar.scale(1, 0.62, 1); parts.push(bar);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const k = new THREE.SphereGeometry(0.022, 12, 8); k.scale(1, 0.62, 1); k.translate(sx * 0.045, 0, sz * 0.016); parts.push(k); }
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed())); g.translate(0, 0.0137, 0);
  for (const p of parts) p.dispose();
  return g;
}
// A SMALL FISH: its body a long round shape, flattened side to side, its tail a thin fan (11 cm)
export function fishGeometry() {
  const body = new THREE.SphereGeometry(0.04, 16, 10); body.scale(1.15, 0.5, 0.32); body.rotateX(Math.PI / 2);
  // (lying on its side: its flat side down)
  const tail = new THREE.BufferGeometry(), t = [[-0.04, 0, 0], [-0.075, 0, 0.026], [-0.075, 0, -0.026]];
  tail.setAttribute('position', new THREE.Float32BufferAttribute([...t[0], ...t[1], ...t[2], ...t[0], ...t[2], ...t[1]], 3));
  const b2 = body.toNonIndexed(); b2.deleteAttribute('normal'); b2.deleteAttribute('uv');
  const g = mergeGeometries([b2, tail]); g.computeVertexNormals(); g.translate(0.005, 0.0135, 0);
  body.dispose(); b2.dispose(); tail.dispose();
  return g;
}

export function makeTreats({ scene, spots, kind = 'dog', usable = null }) {
  const group = new THREE.Group(); group.name = 'planet: treats'; scene.add(group);
  const geo = kind === 'cat' ? fishGeometry() : biscuitGeometry();
  const mat = kind === 'cat' ? new THREE.MeshStandardMaterial({ color: 0xd4a36a, roughness: 0.42, metalness: 0.35 }) : new THREE.MeshStandardMaterial({ color: 0xb9814a, roughness: 0.92, metalness: 0 });
  const ringG = new THREE.RingGeometry(TREAT.ring[0], TREAT.ring[1], 40); ringG.rotateX(-Math.PI / 2);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false });
  const list = spots.map((p, i) => {
    const m = new THREE.Mesh(geo, mat); m.scale.setScalar(TREAT.size); m.position.set(p[0], p[1], p[2]); m.rotation.y = i * 2.1 + 0.4;
    const r = new THREE.Mesh(ringG, ringM); r.position.set(p[0], p[1] + 0.02, p[2]); r.renderOrder = 2;
    group.add(m, r);
    return { x: p[0], y: p[1], z: p[2], m, r, taken: false, k: 1 };
  });
  // THE PROMPT (the game's own look): the treat's name, and its button (E)
  const name = kind === 'cat' ? 'A small fish' : 'A dog biscuit';
  let el = null, offer = -1, clock = 0;
  const api = { list, onTake: null, get left() { return list.filter((t) => !t.taken).length; }, get taken() { return list.filter((t) => t.taken).length; }, get offered() { return offer; } };
  function take(i) {
    const t = list[i]; if (!t || t.taken) return false;
    t.taken = true; t.k = 1; offer = -1; if (el) el.hidden = true;
    if (api.onTake) api.onTake(i);
    return true;
  }
  api.take = take;
  if (typeof document !== 'undefined') {
    el = document.createElement('div'); el.className = 'pnj-prompt ptreat'; el.hidden = true;
    el.innerHTML = `<div class="pnj-pw"><b>Treat</b><small>${name}</small></div><button type="button" class="pnj-go">Pick up<kbd>E</kbd></button>`;
    el.querySelector('button').addEventListener('click', () => { if (offer >= 0) take(offer); });
    document.body.appendChild(el);
  }
  const onKey = (e) => { if (!el || el.hidden || e.repeat || (e.key !== 'e' && e.key !== 'E')) return; const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return; if (offer >= 0) { e.preventDefault(); e.stopImmediatePropagation(); take(offer); } };
  if (typeof addEventListener !== 'undefined') addEventListener('keydown', onKey, true);
  const offMouse = usable ? usable.add({ name: 'treat', ready: () => offer >= 0, shape: () => (offer >= 0 ? list[offer].m : null), use: () => { if (offer >= 0) take(offer); } }) : null;
  api.update = (dt, player) => {
    clock += dt;
    offer = -1;
    if (player && player.pos) {
      let bd = TREAT.reach;
      list.forEach((t, i) => { if (t.taken) return; const d = Math.hypot(player.pos.x - t.x, player.pos.z - t.z); if (d < bd && Math.abs(player.pos.y - t.y) < 1.2) { bd = d; offer = i; } });
    }
    if (el) { const show = offer >= 0; if (el.hidden === show) el.hidden = !show; }
    for (const t of list) {
      if (t.taken) { if (t.k > 0) { t.k = Math.max(0, t.k - dt / TREAT.gone); t.m.scale.setScalar(TREAT.size * t.k); t.m.position.y = t.y + (1 - t.k) * 0.5; t.r.visible = false; if (t.k <= 0) t.m.visible = false; } continue; }
      t.r.material.opacity = 0.22 + 0.13 * Math.sin(clock * 2.4);
    }
  };
  api.dispose = () => {
    if (typeof removeEventListener !== 'undefined') removeEventListener('keydown', onKey, true);
    if (offMouse) offMouse(); if (el) el.remove();
    group.removeFromParent(); geo.dispose(); mat.dispose(); ringG.dispose(); ringM.dispose();
  };
  return api;
}
