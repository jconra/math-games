// THE TOOLS, ALWAYS THERE: what you carry that is held in a hand, small at the lower edge of the picture, each with its key's number beside it, if that is asked for on the page of settings (setpage.js).
// The game's maker: "the tool bar can just be on the inventory menu and not be shown all the time. Maybe it can be an option in the settings", and "I want to try to keep the screen as clear as
// possible": so off to begin with; no box round it; only the tools you have; and gone while anything else is up, or a sign hangs where it is, or the page's own line of help is there.
//   const T = makeToolbar(G, own)     T.step(dt, clear) (clear: nothing else is up), T.draw(renderer), T.pressed(x, y) -> true if it was a tool of it that was pressed; T.row [{ id, x, y, w, h }], on the page
import * as THREE from 'three';
import { Panel } from '../../labs/holo-ui/holo.js?v=10';
import { glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write } from '../../labs/holo-ui/type.js?v=4';
export const BAR = { cell: 50, high: 40, up: 10, calm: 0.8, map: 170, buttons: 84 };          // (points: one tool, how high, how far over the edge; how strong it is drawn; and what the small map and a thumb's round buttons take of the edge)
// where it lies: n tools in a window W wide: the middle, or the middle of what the small map in its corner and the round buttons leave. -> how far right of the middle its own middle is
export function barAt(n, W, { touch = false, map = !touch } = {}) { const half = n * BAR.cell / 2, l = -W / 2 + (map ? BAR.map : 10), r = W / 2 - (touch ? BAR.buttons : 10); if (-half >= l && half <= r) return 0; return Math.max(l + half, Math.min(r - half, 0)); }
// (as many as the edge has room for beside the map or the buttons)
export const most = (W, touch) => Math.max(1, Math.floor((W - 10 - (touch ? BAR.buttons : BAR.map)) / BAR.cell));
export function makeToolbar(G, own) {
  const { carry, input, camera, signs } = G, A = carry.A, scene = new THREE.Scene(), P = new Panel({ s: 1, w: BAR.cell, h: BAR.high, depth: false, order: 72, draw }), help = document.getElementById('help'), v = new THREE.Vector3(); scene.add(P.group); P.speed = 5; let row = [], seen = '', at = [0, 0], shy = 1;
  function draw(g) { const list = []; row.forEach((id, i) => { const x = i * BAR.cell, on = carry.hand === id || carry.left === id; write(g, String(i + 1), x + 4, 25, 11, { colour: on ? INK.hot : INK.soft }); list.push({ key: 't' + i, id, x: x + 30, y: 18, size: 32, hot: on }); if (on) { g.beginPath(); g.moveTo(x + 17, BAR.high - 3); g.lineTo(x + 43, BAR.high - 3); glow(g, 1.6, '#8ad6ff', 0.8); } }); P.items(list); }
  // (does a sign hang there? the panel of it as it is seen, a little wider)
  const under = () => { const S = signs.prompt.panel; if (!S.want || !S.group.visible) return false; let x0 = 1e9, x1 = -1e9, y0 = 1e9; for (const [a, b] of [[0, 0], [S.w, 0], [0, S.h], [S.w, S.h]]) { S.spot(a, b, 0, v); S.group.localToWorld(v).project(camera); if (v.z > 1) return false; const x = v.x * A.W / 2, y = v.y * A.H / 2; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); } const half = row.length * BAR.cell / 2 + 14; return y0 < -A.H / 2 + BAR.up + BAR.high + 14 && x1 > at[0] - half && x0 < at[0] + half; };
  const T = { P, get on() { return P.want > 0 && shy > 0.5; }, get row() { const x = A.W / 2 + at[0] - row.length * BAR.cell / 2, y = A.H - BAR.up - BAR.high; return row.map((id, i) => ({ id, x: x + i * BAR.cell, y, w: BAR.cell, h: BAR.high })); },
    pressed(x, y) { if (!T.on) return false; const q = T.row.find((r) => x >= r.x && x < r.x + r.w && y >= r.y - 6 && y <= r.y + r.h + BAR.up); if (!q) return false; A.pick(q.id); return true; },
    step(dt, clear) {
      const now = own.bar ? A.row().filter(Boolean).slice(0, most(A.W, !!input.touch)) : [], key = now.join() + '|' + carry.hand + '|' + carry.left + '|' + A.W + 'x' + A.H + input.touch; if (key !== seen) { seen = key; if (now.length) { row = now; const W = row.length * BAR.cell; if (P.w !== W) P.size(W, BAR.high); at = [barAt(row.length, A.W, { touch: !!input.touch }), -A.H / 2 + BAR.up + BAR.high / 2]; P.group.position.set(at[0], at[1], 0); } P.dirty = true; }
      P.show(now.length > 0 && clear); shy += ((under() || help?.classList.contains('on') ? 0 : 1) - shy) * (1 - Math.exp(-dt * 9)); P.alpha = BAR.calm * shy; P.update(dt);
    },
    draw(r) { if (!P.group.visible || P.alpha < 0.02) return; const auto = r.autoClear; r.autoClear = false; r.clearDepth(); r.render(scene, carry.hudCam); r.autoClear = auto; } };
  return T;
}
