// THE BACKPACK IN THE CORNER: what you carry, in the lower right of the screen, as light, turning slowly as the things in it do, with its key in a small box: a click or a tap opens it, and Make and Plan are on
// its tabs. The game's maker: "people may not know to use the i key. Maybe it could be a hologram style backpack with a small box with the letter "I" in it". What is pressed is the page's own button over it
// (index.html #bag, seen through; game.css says where), so that it is found by a screen reader too; whoever puts that button away (base.js, map.js, gather.js) puts this away with it.
//   const B = makePackButton({ hud, el })      B.update(dt, { on, touch, call })      on: there is a pack and nothing open over it; call: it wants to be seen (the first thing came in, it is full)      B.shown
import { Panel } from '../../labs/holo-ui/holo.js?v=10';
import { BUILD, CELL as C } from '../../labs/holo-ui/items.js?v=6';
import { drawFrame, outline, glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write } from '../../labs/holo-ui/type.js?v=4';
import { UNIT } from '../../labs/holo-ui/unit.js?v=1';
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), SIDE = 76, LOOK = 0.3;
// (a soft box: rings of a rounded oblong, each [height, half its width, half its depth], about a middle)
const soft = (m, rows, cell, z0 = 0, o = {}) => { const n = 20; m.skin(rows.map(([y, w, d]) => Array.from({ length: n }, (_, i) => { const a = -i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.45); return V(r(c) * w, y, z0 + r(s) * d); })), cell, { u: 3, v: 2, eu: 5, ev: 1, ...o }); };
BUILD.backpack ||= (m) => {
  soft(m, [[-0.46, 0.02, 0.01], [-0.46, 0.27, 0.15], [-0.4, 0.33, 0.19], [0.1, 0.34, 0.2], [0.24, 0.31, 0.18]], C.hide); soft(m, [[0.02, 0.35, 0.22], [0.04, 0.36, 0.225], [0.22, 0.34, 0.21], [0.33, 0.25, 0.14], [0.34, 0.02, 0.01]], C.leather);
  soft(m, [[-0.38, 0.02, 0.01], [-0.38, 0.19, 0.06], [-0.34, 0.21, 0.075], [-0.1, 0.2, 0.07], [-0.07, 0.02, 0.01]], C.leather, 0.24);
  m.tube([V(-0.36, 0.42, 0), V(0, 0.42, 0), V(0.36, 0.42, 0)], 0.095, 10, C.fibre, { v: 3, eu: 5, ev: 2 }); for (const x of [-0.2, 0.2]) { m.tube([V(x, 0.34, 0.1), V(x, 0.43, 0.12), V(x, 0.53, 0), V(x, 0.43, -0.12), V(x, 0.34, -0.1)], 0.016, 5, C.cord, { eu: 5, ev: 2 }); m.tube([V(x * 0.7, 0.2, 0.225), V(x * 0.7, -0.03, 0.245), V(x * 0.7, -0.12, 0.315)], 0.018, 5, C.cord, { eu: 5, ev: 2 }); }
  for (const x of [-0.17, 0.17]) m.tube([V(x, 0.24, -0.17), V(x * 1.2, 0.1, -0.31), V(x * 1.35, -0.14, -0.33), V(x * 1.3, -0.38, -0.17)], 0.032, 6, C.leather, { v: 4, eu: 6, ev: 2 });
};

export function makePackButton({ hud, el }) {
  let over = false, key = true, looked = 0, calls = false; if (el) { el.addEventListener('pointerenter', (e) => { over = e.pointerType !== 'touch'; }); el.addEventListener('pointerleave', () => { over = false; }); }
  const P = new Panel({ s: 1, w: SIDE, h: SIDE, depth: false, order: 40, draw: (g) => {
    const hot = over || calls; drawFrame(g, 0, 0, SIDE, SIDE, { cut: [14, 6, 14, 6], inner: 0, grid: 0, film: hot ? 0.72 : 0.42, line: hot ? 1.8 : 1.1 }); P.items([{ key: 'pack', id: 'backpack', x: SIDE / 2, y: SIDE / 2, z: 1, size: 54, hot }]); if (!key) return;
    g.beginPath(); outline(-5, SIDE - 21, 26, 26, { cut: [7, 0, 7, 0] }).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = hot ? 'rgba(110, 200, 255, 0.85)' : 'rgba(28, 104, 168, 0.9)'; g.fill(); glow(g, 1.4, '#bfe9ff', 0.9); write(g, 'I', 8, SIDE - 3, 13, { align: 'center', colour: '#ffffff', weight: 1.25 });
  } }); P.speed = 5; hud.add(P.group); let was = '';
  return { panel: P, get shown() { return P.group.visible; }, hide() { P.show(false); P.open = 0; P.group.visible = false; }          /* (at once: nothing of the pack is drawn on while you plan from above) */,
    update(dt, { on, touch = false, call = false, W, H }) {
      const shows = !!on && !!el && !el.hidden && el.style.display !== 'none' && el.style.visibility !== 'hidden'; if (!shows) over = false; calls = call; if (key === !!touch) { key = !touch; P.dirty = true; } const now = [over, call].join(); if (now !== was) { was = now; P.dirty = true; }
      if (shows && ((looked -= dt) <= 0 || !P.want)) { looked = LOOK; const r = el.getBoundingClientRect(), k = UNIT.k || 1; if (r.width) { P.group.position.set((r.left + r.width / 2) / k - W / 2, H / 2 - (r.top + r.height / 2) / k, 0); P.group.scale.setScalar(r.width / k / SIDE); } }
      P.show(shows); P.update(dt);
    } };
}
