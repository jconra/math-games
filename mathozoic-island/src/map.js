// THE MAP, IN THE GAME: the Hologram UI Lab's own (labs/holo-ui/map.js), both of it, over the real island: the small round one in a corner, which turns as
// you turn, from the moment you are out on the island; and the large one over the screen on M, or a click or a tap on the small one, which M, Esc, its X or a
// click beside it folds away. While the large one is up you stand still and a drag turns the map, as in the lab; the island goes on.
//   It stands on carry.js's screen of light (carry.map: told there of the size, each frame before and after you walk, the presses, the drawing).
//   What it shows, and what of it nobody has decided: rules.js map. What is marked, and the land as the map reads it: mapland.js. How finely: the 'relief' dial
//   A = makeIslandMap({ ... })   A.open  the large one is up   A.show(on)   A.shown  there is something of it to draw   A.M  the lab's own handle
//   WHERE YOU HAVE NOT BEEN IT IS DARK, both of it (mapland.js makeBeen: rules.js map.seen): it fills in as you walk, and what is known is in the save (plain). The lab, your fences, your
//   partner and the animals you have tamed, or have begun to feed, are always on it.
//   MARKS, for any part of the game that finds or makes a place worth going back to:
//     A.mark(id, { x, z, kind, name, quiet })   there from now on, on both maps, wherever you are; again with the same id moves or renames it. kind: 'ore', 'crate', 'nest', 'pack' (where yours lies),
//                              'tame', 'building', 'tower', or 'spot' for anything else; name: what it says when it is pointed at. A new one sounds, once; quiet: true, as a saved game is opened: it does not.
//                              The map keeps none of them: whose mark it is puts it back as the game is opened
//     A.unmark(id)
//     A.go(id)                 the small map points the way there with a line of light until you are there; go(null): no more. (A press on a mark on the large one does it. 'lab' and 'partner' are marks too)
//     A.animals                false; true: every dinosaur near you is on both; or a list of { x, z, r }: those within r metres of such a place (a tower that listens). What eats meat has a shape of its own
//     had: plain() of another day; 'before': a save from before the map was dark; null: a new game
//     isle(): the island, or null while there is none     out(): are you out (or have you been)     asking(): is a question's card up     place: { x, z, r } the lab
import { makeMap, signOf } from '../../labs/holo-ui/map.js?v=15';
import { UNIT, spotOf } from '../../labs/holo-ui/unit.js?v=1';
import { RULES } from './rules.js?v=13';
import { landSteps, marked, beasts, makeMarks, makeBeen, FADE } from './mapland.js?v=4';
import { landAt } from '../../labs/holo-ui/maplogic.js?v=3';
import { EDGE } from '../../labs/holo-ui/holo.js?v=10';

const LOOK = 0.35, STRAY = 3, SPARE = 9, PIECE = 3, STEP = 2, HERE = 9, OLD = 160, POSTS = 2.4;      // (seconds between two looks at what stands near, or so many metres walked; how much further than the edge is looked; thousandths of a second a frame for reading the land. STEP: metres walked between two looks round at what can be seen; HERE: so near a place you are there; OLD: how far round the lab is known in a save from before the map was dark; POSTS: seconds between two looks at the fences)
// HOW MUCH THE LARGE ONE SHOWS: what you know of the island, with the dark all round it, so the first of it can be read and the table is no smaller nor larger than what you have seen; the whole island once you have been all over it. [as
// far as so many metres each way: a line every so many metres up, squares of so many]. LEAST: it never shows less than this
const CUTS = [[330, 5, 50], [700, 10, 100], [1200, 20, 200], [Infinity, 50, 500]], LEAST = 130;
const CORNER = { w: 84, up: 74 }, STRIP = 640;       // (half the small map's drawing and a little, points; how wide the page's own strip of help can be, low in the middle: in a window where it would reach the map, the map stands over it; up to 600 wide the strip is at the top: game.css .mi-help)
export function makeIslandMap({ carry, input, canvas, renderer, view, me, partner, name, isle, out, asking = () => false, place, play = () => {}, had = null, rules = RULES.map }) {
  const A = carry.A, whole = rules.large === 'island', sees = whole ? 1800 : rules.large, marks = makeMarks(), you = { get x() { return me.pos.x; }, get z() { return me.pos.z; }, get yaw() { return me.heading; } }, mate = partner.pos, mid = whole ? { x: 0, z: 0 } : you, far = [sees, sees];
  const pins = [], posts = [], own = new Map(), wild = makeMarks(); let goal = null, lit = null, been = null, stood = null, fences = 0, pinned = '', over = null, stays = null, cut = whole ? CUTS[CUTS.length - 1].slice(1) : [5, 50];
  const M = makeMap(A, { land: { round: place }, you, partner: mate, marks: marks.list, most: 700, largeMarks: [{ x: place.x, z: place.z, kind: 6 }],
    small: { sees: rules.small, square: 20, line: 2, high: 40, rise: rules.small * 0.11, rim: rules.small * 0.14, sizes: [4.5, 5, 14], beside: 11 },
    large: whole ? { sees: far, round: true, square: 500, line: 50, high: 330, lift: 1.1, base: 0, mid, sizes: [4.5, 5, 15], beside: 18 } : { sees: far, round: true, square: 50, line: 5, high: 90, lift: 1.2, rise: sees * 0.3, mid, sizes: [4.5, 5, 15], beside: 18 },
    pins, get goal() { return goal; },
    names: [{ t: 'You', at: you, hot: true }, { t: name, at: mate, hot: true }, { t: 'Lab', at: place }, { t: '', at: place, hot: true }], says: { get left() { return [`${cut[1]} m squares, a line every ${cut[0]} m up`, `${cut[1]} m squares`]; }, key: '', get right() { return (input.touch ? 'Tap' : 'Click') + ' a mark to find it.  Drag to turn'; }, get short() { return (input.touch ? 'Tap' : 'Click') + ' a mark to find it'; }, get shuts() { return input.touch ? '' : 'M'; } } });
  let may = false, land = null, steps = null, looked = 0, from = null, touch = null, press = null, last = null;

  // ── the land, read out of the island's file a little a frame as soon as there is an island (behind the wait, nearly always), then put on the graphics card ──
  const send = []; function read() {
    if (send.length) { renderer.initTexture(send.shift()); return; } const I = isle(); if (land || !I) return; steps ||= landSteps(I.L); const t0 = performance.now(); let s; do s = steps.next(); while (!s.done && performance.now() - t0 < PIECE); if (!s.done) return;
    land = s.value; if (whole) { mid.x = land.mid.x; mid.z = land.mid.z; far[0] = far[1] = Math.ceil(land.reach * 1.05); } send.push(...M.read(land.near, whole ? land.far : land.near)); been = makeBeen(land.wide, rules.seen, had === 'before' ? null : had); if (had === 'before') been.known(place.x, place.z, OLD); lit = M.know(been); send.push(lit); carry.size(A.W, A.H);
  }
  // ── where you have been: looked round again each few steps; the light runs out from you by itself (mapland.js makeBeen) ──
  function round(dt) { if (!been) return; if (may && (!stood || Math.hypot(me.pos.x - stood[0], me.pos.z - stood[1]) > STEP)) { stood = [me.pos.x, me.pos.z]; been.look(...stood, landAt(land.near, ...stood)[0]); } if (been.step(dt)) lit.needsUpdate = true; }
  // ── what is always on it, and what other parts of the game have marked ──
  // (your fences, a dot a post: at the large one's size a small bright outline. A save from before the map was dark knows the land round them)
  function fenced(I) { posts.length = 0; const F = I.fence; if (!F) return; for (const id of F.runs()) for (const p of F.run(id).pieces) if (p.built) for (const [x, , z] of [p.a, p.b]) posts.push({ x, z, kind: 10, on: 1 }); if (C.adds) posts.push(...C.adds()); /* (what another part has that lies there as a line does: bridge.js) */ if (had === 'before' && been) { for (const p of posts) been.known(p.x, p.z, rules.seen.round); had = null; lit.needsUpdate = true; } }
  function tamed(I) { const now = new Set(); for (const a of I.tame?.list?.() || []) if (a.x != null && (a.tame || (a.trust > 0 && !a.egg))) { now.add('tame ' + a.id); C.mark('tame ' + a.id, { x: a.x, z: a.z, kind: 'tame', name: a.tame ? a.name : a.name + ' you are feeding', quiet: true }); } for (const id of own.keys()) if (/^tame /.test(id) && own.get(id).mine && !now.has(id)) C.unmark(id); }
  function pin(dt) { const k = 1 - Math.exp(-dt * 7); pins.length = 0; for (const p of posts) pins.push(p); for (const [id, q] of own) { q.x += (q.tx - q.x) * k; q.z += (q.tz - q.z) * k; q.on = Math.max(0, Math.min(1, q.on + (q.gone ? -dt : dt) / FADE)); if (q.gone && !q.on) own.delete(id); else pins.push(q); } for (const q of wild.list) pins.push(q); }
  // (the marks a press can choose: the lab, your partner, and those of `own`)
  const placeOf = (id) => (id === 'lab' ? { x: place.x, z: place.z, name: 'Lab', i: 2 } : id === 'partner' ? { get x() { return mate.x; }, get z() { return mate.z; }, name, i: 1 } : own.get(id) && !own.get(id).gone ? own.get(id) : null);
  const far10 = (q) => { const d = Math.hypot(q.x - me.pos.x, q.z - me.pos.z); return d < 10 ? 'here' : Math.round(d / 10) * 10 + ' m'; };
  function under(m, pad) { let best = null, d = pad; for (const id of ['lab', 'partner', ...own.keys()]) { const q = placeOf(id); if (!q) continue; const [x, y] = M.spot(q.x, q.z), r = Math.hypot(x - m.x, y - m.y); if (r < d) { d = r; best = id; } } return best; }
  // (what is pointed at, or else what you go to, says its name and how far off it is; the lab and your partner have their names there always, and with nothing pointed at the pack you left has its own)
  function says() { const id = over || stays || (own.has('left pack') ? 'left pack' : null), q = id && placeOf(id); M.name(1, name + (id === 'partner' ? ', ' + far10(q) : '')); M.name(2, 'Lab' + (id === 'lab' ? ', ' + far10(q) : '')); M.name(3, q && !q.i ? q.name + ', ' + far10(q) : '', q && !q.i ? q : null); }
  function lead(dt) { const q = stays && placeOf(stays), there = q && Math.hypot(q.x - me.pos.x, q.z - me.pos.z) < (stays === 'lab' ? place.r + 3 : HERE); if (stays && (!q || there)) stays = null; if (!goal && !q) return; goal ||= { x: q.x, z: q.z, k: 0 }; if (stays && q) { goal.x = q.x; goal.z = q.z; } goal.k = Math.max(0, Math.min(1, goal.k + (stays ? dt : -dt) / FADE)); if (!goal.k && !stays) goal = null; }
  // ── what stands near, a few times a second ──
  const within = (x, z) => Math.hypot(x - me.pos.x, z - me.pos.z) < rules.small * 0.97;
  function look(dt) { looked -= dt; if (looked > 0 && from && Math.hypot(me.pos.x - from[0], me.pos.z - from[1]) < STRAY) return; const I = isle(); if (!I) return; looked = LOOK; if (from && Math.hypot(me.pos.x - from[0], me.pos.z - from[1]) > SPARE) marks.clear(); from = [me.pos.x, me.pos.z]; marks.seen(marked(I.near(from[0], from[1], rules.small + SPARE)), within);
    if (performance.now() - fences > POSTS * 1000) { fences = performance.now(); fenced(I); } tamed(I); const W = C.animals; if (W || wild.list.length) { const all = W === true ? I.near(from[0], from[1], rules.small + SPARE, 'animals').animals : (W || []).flatMap((t) => I.near(t.x, t.z, t.r, 'animals').animals); wild.seen(beasts(all).filter((q, i, l) => !own.has('tame ' + q.id.slice(1)) && l.findIndex((o) => o.id === q.id) === i)); } }

  // ── its places on the screen ── (with keys: the lab's own corner, lower left. By touch the thumb that walks is there: at the right, over the two round buttons)
  // (beside: for the small word that has the lower left corner else, carry.js: how far in it starts, and how high it stands at the least: right of the map, or in a narrow window over it)
  function size(W = A.W, H = A.H) {
    touch = input.touch; const small = touch || W < 700, k = small ? 0.82 : 1, low = H < 520, side = touch ? rules.corner.touch : rules.corner.keys, x = side === 'left' ? -W / 2 + CORNER.w * k + 18 : W / 2 - CORNER.w * k - 10, foot = touch && side === 'right' ? 142 : W > 600 && W < STRIP + 2 * (CORNER.w * 2 * k + 18) ? 58 : 14;
    /* (the signs of things keep clear of it, and of a thumb's buttons under it: labs/holo-ui/holo.js keepIn) */ EDGE.left = EDGE.right = null; EDGE[side === 'left' ? 'left' : 'right'] = [CORNER.w * 2 * k + (side === 'left' ? 18 : 10), 1 - (foot + CORNER.up * 2 * k) / H];
    C.beside = side !== 'left' ? [0, 0] : W < 700 ? [0, foot + CORNER.up * 2 * k + 22] : [CORNER.w * 2 * k + 14, 0]; M.layout(W, H, [x, -H / 2 + CORNER.up * k + foot], { k, ...(low ? { size: [Math.min(1000, W - 56), H - 40], at: 0 } : null), across: (w, h) => Math.min(w * 0.94, h * 1.1) });
  }
  // (the page's round buttons are put by while the large one is up: they lie on it, and do nothing then)
  const buttons = (on) => { for (const id of ['eyes', 'bag', 'menu']) { const b = document.getElementById(id); if (b) b.style.display = on ? '' : 'none'; } };
  function frame() {
    if (!whole || !been || !land) return; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, base = Infinity; const n = been.n, half = n * been.cell / 2, at = (x, z) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); };
    const every = (f) => { for (let k = 0; k < been.want.length; k++) if (been.want[k] > 60) f((k % n + 0.5) * been.cell - half, (Math.floor(k / n) + 0.5) * been.cell - half, k); for (const q of [place, me.pos, mate, ...own.values()]) f(q.x, q.z); };
    every((x, z, k) => { at(x, z); if (k !== undefined) base = Math.min(base, land.wide.high[k]); });
    const all = land.reach * 1.05, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; let r = 0; const by = (x, z) => { r = Math.max(r, Math.hypot(x - cx, z - cz)); }; every(by); let sees = Math.max(LEAST, r * 1.1 + 35), k = Math.min(1, Math.max(0, (sees - all * 0.8) / (all * 0.2))); sees = Math.min(all, sees); mid.x = cx + (land.mid.x - cx) * k; mid.z = cz + (land.mid.z - cz) * k;
    const [, line, square] = CUTS.find((c) => sees <= c[0]); cut = [line, square]; M.frame({ sees, line, square, base: sees >= all || !isFinite(base) ? 0 : base }); size();
  }
  function show(on) { if (on === M.open || (on && !may)) return; if (on) { carry.own.show(false); frame(); } M.show(on); input.enabled = !on; press = null; over = null; buttons(!on); canvas.style.cursor = ''; play(on ? 'inventory opens' : 'inventory shuts'); }

  // ── the keys and the pointer while the large one is up (the rest of the page hears none of them then: input.enabled) ──
  addEventListener('keydown', (e) => {
    if (!M.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const pack = e.code === 'KeyI' || e.code === 'Tab'; if (e.code !== 'KeyM' && e.code !== 'Escape' && !pack) return;
    show(false); if (pack) { e.preventDefault(); input.press('KeyI'); } e.stopImmediatePropagation();
  });
  const at = (P, e, pad = 0) => { const m = spot(P, ...spotOf(e, canvas)); return m && { ...m, r: P.at(m.x, m.y, pad), on: m.x > 0 && m.y > 0 && m.x < P.w && m.y < P.h }; };
  // (where a point of the canvas is on a panel: both lie flat before the eye, so it is plain arithmetic)
  function spot(P, x, y) { const g = P.group, k = g.scale.x; return P.group.visible ? { x: (x - A.W / 2 - g.position.x) / k + P.w / 2, y: (y - A.H / 2 + g.position.y) / k + P.h / 2 } : null; }
  canvas.addEventListener('pointerdown', (e) => { if (!M.open || press || (e.pointerType === 'mouse' && e.button)) return; const m = at(M.big, e, e.pointerType === 'touch' ? 6 : 0); press = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientX, moved: 0, on: m && (m.r ? 'shut' : m.on) }; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } });
  canvas.addEventListener('pointermove', (e) => {
    last = e.pointerType === 'touch' ? null : e; if (!M.open) return; if (!press) { hover(); return; } if (press.id !== e.pointerId) return; press.moved = Math.max(press.moved, Math.hypot(e.clientX - press.x, e.clientY - press.y)); M.drag(e.clientX - press.last); press.last = e.clientX;
  });
  for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, (e) => { if (!press || press.id !== e.pointerId) return; const p = press; press = null; if (!M.open || k === 'pointercancel' || p.moved > (e.pointerType === 'touch' ? 12 : 6)) return; const m = at(M.big, e, e.pointerType === 'touch' ? 6 : 0); if ((p.on === 'shut' && m.r) || (!p.on && !m.on)) show(false); else if (m) { const id = under(m, e.pointerType === 'touch' ? 26 : 16); if (id) C.go(stays === id ? null : id); } });
  canvas.addEventListener('pointerleave', () => { last = null; });
  // (the mouse over the X, or over the small map)
  let hot = false; function hover() { const P = M.open ? M.big : M.rim, m = last && !last.buttons && (M.open || M.rim.want) ? at(P, last) : null, found = m && M.open && !m.r ? under(m, 16) : null, on = !!(m && (M.open ? m.r || found : inRim(m))); over = found; if (M.open) M.big.setHot(m && m.r ? 'shut' : null); if (on !== hot) { hot = on; canvas.style.cursor = on ? 'pointer' : ''; } }
  const inRim = (m, pad = 0) => ((m.x - M.rim.w / 2) / (74 + pad)) ** 2 + ((m.y - 62) / (55 + pad)) ** 2 < 1;

  const C = {
    animals: rules.animals,
    mark(id, { x, z, kind = 'spot', name = '', quiet = false }) { const q = own.get(id), mine = /^tame /.test(id); if (q && !q.gone) { q.tx = x; q.tz = z; q.kind = signOf(kind); if (name) q.name = name; return; } own.set(id, { x, z, tx: x, tz: z, kind: signOf(kind), name: name || 'Place', on: 0, mine }); if (!quiet && may) play('place found'); },
    unmark(id) { const q = own.get(id); if (q) q.gone = true; if (stays === id) stays = null; }, go(id) { stays = id && placeOf(id) ? id : null; }, get going() { return stays; }, get list() { return [...own].filter(([, q]) => !q.gone).map(([id, q]) => ({ id, x: q.tx, z: q.tz, kind: q.kind, name: q.name })); },
    get been() { return been; }, plain: () => (been ? been.plain() : had && had !== 'before' ? had : null),
    // (your partner is somebody else, or called something else, from now on)
    named: (t) => { name = t; M.name(1, t); },         // (kept: says(), above, writes it again with how far off they are)
    M, marks, show, you, beside: [0, 0], get open() { return M.open; }, get shown() { return M.shown; }, get land() { return land; }, size,
    // before you are walked: M
    before() { may = out(); if (!may) { if (M.open) show(false); return; } if (input.tap('KeyM')) show(true); },
    // after you are walked and the camera is placed
    update(dt) {
      read(); if (input.touch !== touch) carry.size(A.W, A.H); round(dt); if (may) { look(dt); marks.step(dt); wild.step(dt); pin(dt); lead(dt); } if (M.open) says(); M.update(dt, A.camera, view.yaw + Math.PI, may && !!land && !carry.own.open && !carry.page /* (your animals' page, and an animal's pack: tamepage.js, beastpack.js) */ && !asking(), renderer.getPixelRatio() * UNIT.k); if (last || hot) hover();
    },
    // a press at a point of the canvas (the page's own: input.js): true if it was the small map's
    pressed(x, y, t) { if (M.open) return true; if (!may || !M.rim.want || M.rim.open < 0.6) return false; const m = spot(M.rim, x, y); if (!m || !inRim(m, t ? 8 : 2)) return false; show(true); return true; },
    // drawn once, all of it, behind the loading notice (on), and folded away again
    warm(on) { M.warm(on, A.camera); },
  };
  return C;
}
