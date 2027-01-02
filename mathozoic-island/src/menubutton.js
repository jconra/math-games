// THE MENU'S BUTTON, in the upper right of the screen: a cog of the same light as the backpack in the corner below it, with its key in a small box. It opens the page of settings (setpage.js): how loud, how
// fine the picture is, how risky the island is. The game's maker had seen that page once and could not find it again: it was behind Escape and a small gear on the pack's page.
// What is pressed is the page's own button over it (index.html #menu, seen through; game.css says where), as with the backpack (packbutton.js): whoever puts those away puts this away too.
//   const B = makeMenuButton({ hud, el })      B.update(dt, { on, touch, W, H })      B.shown
import { Panel } from '../../labs/holo-ui/holo.js?v=10';
import { drawFrame, outline, glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf } from '../../labs/holo-ui/type.js?v=4';
import { UNIT } from '../../labs/holo-ui/unit.js?v=1';

const SIDE = 46, LOOK = 0.3;
export function makeMenuButton({ hud, el }) {
  let over = false, key = true, looked = 0; if (el) { el.addEventListener('pointerenter', (e) => { over = e.pointerType !== 'touch'; P.dirty = true; }); el.addEventListener('pointerleave', () => { over = false; P.dirty = true; }); }
  const P = new Panel({ s: 1, w: SIDE, h: SIDE, depth: false, order: 40, items: false, draw: (g) => {
    drawFrame(g, 0, 0, SIDE, SIDE, { cut: [6, 12, 6, 12], inner: 0, grid: 0, film: over ? 0.72 : 0.42, line: over ? 1.8 : 1.1 }); const c = SIDE / 2, r = 13, ink = over ? '#ffffff' : INK.line;
    g.beginPath(); for (let i = 0; i < 32; i++) { const a = (i + 0.5) / 32 * 2 * Math.PI, q = i % 4 < 2 ? r : r * 0.74; g[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * q, c + Math.sin(a) * q); } g.closePath(); glow(g, 1.6, ink, 0.9); g.beginPath(); g.arc(c, c, r * 0.34, 0, 7); glow(g, 1.4, ink, 0.8); if (!key) return;
    const w = widthOf('Esc', 9) + 9, x = SIDE - w + 3, y = SIDE - 10; g.beginPath(); outline(x, y, w, 16, { cut: [5, 0, 5, 0] }).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = over ? 'rgba(110, 200, 255, 0.85)' : 'rgba(28, 104, 168, 0.9)'; g.fill(); glow(g, 1.2, '#bfe9ff', 0.9); write(g, 'Esc', x + w / 2, y + 11.5, 9, { align: 'center', colour: '#ffffff', weight: 1.2 });
  } }); P.speed = 5; hud.add(P.group);
  return { panel: P, get shown() { return P.group.visible; }, hide() { P.show(false); P.open = 0; P.group.visible = false; },
    update(dt, { on, touch = false, W, H }) {
      const shows = !!on && !!el && !el.hidden && el.style.display !== 'none' && el.style.visibility !== 'hidden'; if (!shows) over = false; if (key === !!touch) { key = !touch; P.dirty = true; }
      if (shows && ((looked -= dt) <= 0 || !P.want)) { looked = LOOK; const r = el.getBoundingClientRect(), k = UNIT.k || 1; if (r.width) { P.group.position.set((r.left + r.width / 2) / k - W / 2, H / 2 - (r.top + r.height / 2) / k, 0); P.group.scale.setScalar(r.width / k / SIDE); } }
      P.show(shows); P.update(dt);
    } };
}
