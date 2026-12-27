// THE MAP, IN THE GAME: the Hologram UI Lab's own (labs/holo-ui/map.js), both of it, over the real island: the small round one in a corner, which turns as
// you turn, from the moment you are out on the island; and the large one over the screen on M, or a click or a tap on the small one, which M, Esc, its X or a
// click beside it folds away. While the large one is up you stand still and a drag turns the map, as in the lab; the island goes on.
//   It stands on carry.js's screen of light (carry.map: told there of the size, each frame before and after you walk, the presses, the drawing).
//   What it shows, and what of it nobody has decided: rules.js map. What is marked, and the land as the map reads it: mapland.js. How finely: the 'relief' dial
//   A = makeIslandMap({ ... })   A.open  the large one is up   A.show(on)   A.shown  there is something of it to draw   A.M  the lab's own handle
//     isle(): the island, or null while there is none     out(): are you out (or have you been)     asking(): is a question's card up     place: { x, z, r } the lab
import { makeMap } from '../../labs/holo-ui/map.js?v=8';
import { RULES } from './rules.js?v=8';
import { landSteps, marked, makeMarks } from './mapland.js?v=2';

const LOOK = 0.35, STRAY = 3, SPARE = 9, PIECE = 3;      // (seconds between two looks at what stands near, or so many metres walked; how much further than the edge is looked; thousandths of a second a frame for reading the land)
const CORNER = { w: 84, up: 74 }, STRIP = 640;       // (half the small map's drawing and a little, points; how wide the page's own strip of help can be, low in the middle: in a window where it would reach the map, the map stands over it; up to 600 wide the strip is at the top: game.css .mi-help)
export function makeIslandMap({ carry, input, canvas, renderer, view, me, partner, name, isle, out, asking = () => false, place, play = () => {}, rules = RULES.map }) {
  const A = carry.A, whole = rules.large === 'island', sees = whole ? 1800 : rules.large, marks = makeMarks(), you = { get x() { return me.pos.x; }, get z() { return me.pos.z; }, get yaw() { return me.heading; } }, mate = partner.pos, mid = whole ? { x: 0, z: 0 } : you, far = [sees, sees];
  const M = makeMap(A, { land: { round: place }, you, partner: mate, marks: marks.list, most: 700, largeMarks: [{ x: place.x, z: place.z, kind: 6 }],
    small: { sees: rules.small, square: 20, line: 2, high: 40, rise: rules.small * 0.11, rim: rules.small * 0.14, sizes: [4.5, 5, 14], beside: 11 },
    large: whole ? { sees: far, round: true, square: 500, line: 50, high: 330, lift: 1.1, base: 0, mid, sizes: [4.5, 5, 15], beside: 13 } : { sees: far, round: true, square: 50, line: 5, high: 90, lift: 1.2, rise: sees * 0.3, mid, sizes: [4.5, 5, 15], beside: 13 },
    names: [{ t: 'You', at: you, hot: true }, { t: name, at: mate, hot: true }, { t: 'Lab', at: place }], says: { left: whole ? ['500 m squares, a line every 50 m up', '500 m squares'] : ['50 m squares, a line every 5 m up', '50 m squares'], key: '', right: 'Drag to turn', get shuts() { return input.touch ? '' : 'M'; } } });
  let may = false, land = null, steps = null, looked = 0, from = null, touch = null, press = null, last = null;

  // ── the land, read out of the island's file a little a frame as soon as there is an island (behind the wait, nearly always), then put on the graphics card ──
  const send = []; function read() {
    if (send.length) { renderer.initTexture(send.shift()); return; } const I = isle(); if (land || !I) return; steps ||= landSteps(I.L); const t0 = performance.now(); let s; do s = steps.next(); while (!s.done && performance.now() - t0 < PIECE); if (!s.done) return;
    land = s.value; if (whole) { mid.x = land.mid.x; mid.z = land.mid.z; far[0] = far[1] = Math.ceil(land.reach * 1.05); } send.push(...M.read(land.near, whole ? land.far : land.near)); carry.size(A.W, A.H);
  }
  // ── what stands near, a few times a second ──
  const within = (x, z) => Math.hypot(x - me.pos.x, z - me.pos.z) < rules.small * 0.97;
  function look(dt) { looked -= dt; if (looked > 0 && from && Math.hypot(me.pos.x - from[0], me.pos.z - from[1]) < STRAY) return; const I = isle(); if (!I) return; looked = LOOK; if (from && Math.hypot(me.pos.x - from[0], me.pos.z - from[1]) > SPARE) marks.clear(); from = [me.pos.x, me.pos.z]; marks.seen(marked(I.near(from[0], from[1], rules.small + SPARE), rules.animals), within); }

  // ── its places on the screen ── (with keys: the lab's own corner, lower left. By touch the thumb that walks is there: at the right, over the two round buttons)
  // (beside: for the small word that has the lower left corner else, carry.js: how far in it starts, and how high it stands at the least: right of the map, or in a narrow window over it)
  function size(W = A.W, H = A.H) {
    touch = input.touch; const small = touch || W < 700, k = small ? 0.82 : 1, low = H < 520, side = touch ? rules.corner.touch : rules.corner.keys, x = side === 'left' ? -W / 2 + CORNER.w * k + 18 : W / 2 - CORNER.w * k - 10, foot = touch && side === 'right' ? 142 : W > 600 && W < STRIP + 2 * (CORNER.w * 2 * k + 18) ? 58 : 14;
    C.beside = side !== 'left' ? [0, 0] : W < 700 ? [0, foot + CORNER.up * 2 * k + 22] : [CORNER.w * 2 * k + 14, 0]; M.layout(W, H, [x, -H / 2 + CORNER.up * k + foot], { k, ...(low ? { size: [Math.min(1000, W - 56), H - 40], at: 0 } : null), across: (w, h) => Math.min(w * 0.94, h * 1.1) });
  }
  // (the page's round buttons are put by while the large one is up: they lie on it, and do nothing then)
  const buttons = (on) => { for (const id of ['eyes', 'bag']) { const b = document.getElementById(id); if (b) b.style.display = on ? '' : 'none'; } };
  function show(on) { if (on === M.open || (on && !may)) return; if (on) carry.own.show(false); M.show(on); input.enabled = !on; press = null; buttons(!on); canvas.style.cursor = ''; play(on ? 'inventory opens' : 'inventory shuts'); }

  // ── the keys and the pointer while the large one is up (the rest of the page hears none of them then: input.enabled) ──
  addEventListener('keydown', (e) => {
    if (!M.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const pack = e.code === 'KeyI' || e.code === 'Tab'; if (e.code !== 'KeyM' && e.code !== 'Escape' && !pack) return;
    show(false); if (pack) { e.preventDefault(); input.press('KeyI'); } e.stopImmediatePropagation();
  });
  const at = (P, e, pad = 0) => { const b = canvas.getBoundingClientRect(), m = spot(P, e.clientX - b.left, e.clientY - b.top); return m && { ...m, r: P.at(m.x, m.y, pad), on: m.x > 0 && m.y > 0 && m.x < P.w && m.y < P.h }; };
  // (where a point of the canvas is on a panel: both lie flat before the eye, so it is plain arithmetic)
  function spot(P, x, y) { const g = P.group, k = g.scale.x; return P.group.visible ? { x: (x - A.W / 2 - g.position.x) / k + P.w / 2, y: (y - A.H / 2 + g.position.y) / k + P.h / 2 } : null; }
  canvas.addEventListener('pointerdown', (e) => { if (!M.open || press || (e.pointerType === 'mouse' && e.button)) return; const m = at(M.big, e, e.pointerType === 'touch' ? 6 : 0); press = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientX, moved: 0, on: m && (m.r ? 'shut' : m.on) }; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } });
  canvas.addEventListener('pointermove', (e) => {
    last = e.pointerType === 'touch' ? null : e; if (!M.open) return; if (!press) { hover(); return; } if (press.id !== e.pointerId) return; press.moved = Math.max(press.moved, Math.hypot(e.clientX - press.x, e.clientY - press.y)); M.drag(e.clientX - press.last); press.last = e.clientX;
  });
  for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, (e) => { if (!press || press.id !== e.pointerId) return; const p = press; press = null; if (!M.open || k === 'pointercancel' || p.moved > (e.pointerType === 'touch' ? 12 : 6)) return; const m = at(M.big, e, e.pointerType === 'touch' ? 6 : 0); if ((p.on === 'shut' && m.r) || (!p.on && !m.on)) show(false); });
  canvas.addEventListener('pointerleave', () => { last = null; });
  // (the mouse over the X, or over the small map)
  let hot = false; function hover() { const P = M.open ? M.big : M.rim, m = last && !last.buttons && (M.open || M.rim.want) ? at(P, last) : null, on = !!(m && (M.open ? m.r : inRim(m))); if (M.open) M.big.setHot(on ? 'shut' : null); if (on !== hot) { hot = on; canvas.style.cursor = on ? 'pointer' : ''; } }
  const inRim = (m, pad = 0) => ((m.x - M.rim.w / 2) / (74 + pad)) ** 2 + ((m.y - 62) / (55 + pad)) ** 2 < 1;

  const C = {
    M, marks, show, you, beside: [0, 0], get open() { return M.open; }, get shown() { return M.shown; }, get land() { return land; }, size,
    // before you are walked: M
    before() { may = out(); if (!may) { if (M.open) show(false); return; } if (input.tap('KeyM')) show(true); },
    // after you are walked and the camera is placed
    update(dt) {
      read(); if (input.touch !== touch) carry.size(A.W, A.H); if (may) { look(dt); marks.step(dt); } M.update(dt, A.camera, view.yaw + Math.PI, may && !!land && !carry.own.open && !carry.page /* (your animals' page, and an animal's pack: tamepage.js, beastpack.js) */ && !asking(), renderer.getPixelRatio()); if (last || hot) hover();
    },
    // a press at a point of the canvas (the page's own: input.js): true if it was the small map's
    pressed(x, y, t) { if (M.open) return true; if (!may || !M.rim.want || M.rim.open < 0.6) return false; const m = spot(M.rim, x, y); if (!m || !inRim(m, t ? 8 : 2)) return false; show(true); return true; },
    // drawn once, all of it, behind the loading notice (on), and folded away again
    warm(on) { M.warm(on, A.camera); },
  };
  return C;
}
