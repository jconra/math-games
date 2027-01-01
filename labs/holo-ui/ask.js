// THE QUESTION AT A THING: a card of light beside a tree, a boulder, a bush: the question, its picture, four answers, and a
// Help that works the question's own numbers a step at a time. With the math off, the same call gives a ring that fills while
// the key is held. Used by this lab (chop.js) and made for the game, so nothing of a page's own is asked for here: the
// questions are mathwood-valley/src/math/gathering.js's, the pictures askpics.js's.
//   const K = makeAsk(parent)               one is enough: only one thing is asked about at a time
//   K.open({ at, up, wide, q, secs, ... })  at: the foot of the thing { x, y, z }; up: metres over it the card's middle hangs;
//                                 wide: metres from its middle to its side; who() -> { x, y, z } the feet of whoever works at it (null: nobody seen), to: { x, z }
//                                 where they will stand: the card hangs beside the two of them, right of both, or left of both if there is more room
//        q: a question -> the card; null (math off) -> the ring, full after `secs` seconds of holding the key
//        pick(i, { ms, helped })  each answer as it is picked: record it here        done()  answered, or the ring is full
//        left()                   put away with nothing done                          ringUp  metres over `at` the ring hangs
//   K.update(dt, camera, { W, H, held, touch, top })   each frame: the screen in pixels, the key held or not, by touch or not, and
//                                 how much of the screen's top the page keeps for itself
//   K.press(code) -> true if the key was the card's (1 to 4, H, Esc)       K.click(region)   a region of K.card (holo.js Panel.at)
//   K.back()  what Esc does: Help away, else the card     K.shut()  the card away     K.isOpen, K.helping, K.q
//   K.tell = { up, line, act(r), draw(g, card, box), fold() }   something of the page's own at the foot of Help, folded: one line to press; pressed, it stands where Help's steps were (the
//                                 game: "Is this question confusing?", mathozoic-island/src/tellus.js). None: Help is as it was      K.picked   what was picked so far, in order
//   K.count({ at, wide, ringUp }), K.fill(part, { ticks, number, word }), K.ringOff()   a ring the page fills itself (a tree, a
//                                 blow at a time)
//   K.you = () -> { x, y, z } | null        the feet of whoever works, for every ring: it hangs beside them and the thing, never over their head and hands (logic.js ringBeside). null: nobody seen; unset: as asked
// THE HELP. It opens only when asked for (Help, or H) and closes by its X, Esc, H or Help again; whoever wants it gets an easier one next (gathering.js answer). It is gone through at the reader's own pace, a part at a time (helpparts.js partsOf), by the arrows at the
// picture's sides or the arrow keys: a sum worked on paper goes on a line of its working at a time, any other picture counts itself up. The sums before stay as lines over it, and pressing one shows that part again; the
// picture of the whole problem stands under a worked sum; "? In your head" (or the ? key) says how this part's sum is done without paper. The last part is left at "= ?": the answer is picked on the card, in reach under it.
import * as THREE from 'three';
import { Panel, keepIn } from './holo.js?v=10';
import { drawFrame, drawButton, outline, glow, INK } from './frame.js?v=1';
import { write, widthOf } from './type.js?v=4';
import { pxAt } from './prompt.js?v=11';
import { drawPic, onCard, heightOf, isWide, beside, flow } from './askpics.js?v=5';
import { hangBeside, ringBeside } from './logic.js?v=9';
import { partsOf } from './helpparts.js?v=1';

const W0 = 372, PAD = 24, SIDE = 336, STUCK = 25, YES = 0.55;
// how long each part of a step's picture stays before the next (seconds; words are read)
const PART = { rows: 0.55, counters: 0.9, slab: 0.45, cubes: 0.8, bar: 0.4, ruler: 0.7, area: 0.8 };
const reading = (t) => 0.7 + 0.3 * String(t).split(' ').length, partOf = (s) => (s.pic.type === 'rows' && s.parts > 6 ? 0.4 : PART[s.pic.type] ?? 0.6);

export function makeAsk(parent) {
  const V = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), P = new THREE.Vector3();
  let J = null, cardAt = null, ringAt = null, wrong = new Set(), won = -1, wonT = 0, age = 0, picks = 0, last = -1, help = null, helped = false, touch = false, wideWay = false, plan = null, tried = [], tell = null, parts = []; const FOOT = 24, NAV = 36, UNDER = 90, ARROW = 30, LINES = 3 /* (so many of the sums before it stand over a part) */, board = (s) => s.pic.type === 'board', under = (s, two) => s.whole || (!two && board(s) && parts.length > 1 && isWide(J.q.pic) ? onCard(J.q.pic) : null); /* (the whole problem under a worked sum: with two columns the question's own picture stands beside it already) */

  // ── the card ── where everything on it goes, worked out once for a question (help open or not, one column or two): the
  // answers never move while Help goes through its steps
  const card = new Panel({ w: W0, h: 330, depth: false, order: 54, draw: drawCard, items: false }); parent.add(card.group); card.speed = 3.4;
  function layout() {
    const q = J.q, open = !!help, two = open && wideWay, S = open && !two ? 11 : 12.5, step = S * 1.68, strip = isWide(q.pic), show = !open || two, box = strip ? null : q.pic.type === 'slab' || q.pic.type === 'cubes' ? [142, 104] : [106, 100], L = { S, step, two, words: [], box: null };
    let y = open && !two ? 58 : 60; const room = W0 - 2 * PAD - (show && box ? box[0] + 8 : 0); for (const t of flow(q.lines[0], S, room)) { L.words.push([t, y, 0]); y += step; }
    if (show && box) { L.box = [W0 - PAD - box[0] + 6, 46, box[0], box[1]]; y = Math.max(y, 46 + box[1] + 14); } if (open && !two) y += 2; else y += 3;
    for (const t of flow(q.lines[1], S + 0.8, W0 - 2 * PAD)) { L.words.push([t, y, 1]); y += step + 1; }
    y -= S; if (show && strip) { L.box = [PAD, y + 4, W0 - 2 * PAD, 78]; y += 90; } else y += 8;
    if (open) { const hw = two ? SIDE : W0 - 24, tw = hw - 30, list = Math.max(...parts.map((s, i) => flow(s.say, 10.8, tw - (i ? 0 : 22)).length * 18 + 24 + Math.min(i, LINES) * 18)), pic = Math.max(...parts.map((s) => Math.max(s.head ? 96 : 0, heightOf(s.pic) + (under(s, two) ? UNDER : 0)))), hh = Math.max(tell ? 196 : 0, 22 + list + pic + 12 + NAV + (tell ? FOOT : 0)); L.help = { x: two ? W0 + 10 : 12, y: two ? 14 : y, w: hw, h: hh, tw, pic }; if (!two) y += hh + 12; }
    L.answers = y; y += 40 * 2 + 10; L.foot = y + 5; L.h = y + 54; L.w = W0; if (two) { L.w = W0 + 10 + SIDE + 14; L.h = Math.max(L.h, L.help.h + 28); L.help.pic = Math.min(230, L.help.pic + L.h - 28 - L.help.h); L.help.h = L.h - 28; } return L;
  }
  function relay() { plan = layout(); if (Math.abs(card.w - plan.w) > 0.5 || Math.abs(card.h - plan.h) > 0.5) card.size(plan.w, plan.h); card.dirty = true; }
  // (a small thing to press: by thumb on a phone on its side it answers a little round itself too, LEAST times 40 points each way; left and up: how much of that goes there)
  const press = (C, id, x, y, w, h, left, up, what) => { if (!touch || !wideWay) return C.hit(id, x, y, w, h, what); const W = Math.max(40, w), H = Math.max(40, h); return C.hit(id, x - (W - w ? left : 0), y - (H - h ? Math.min(up, H - h) : 0), W, H, what); };
  const cross = (g, x, y, hot) => { g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); glow(g, 1.3, hot ? '#ffffff' : INK.soft, 0.6); };
  function drawCard(g, C) {
    if (!J || !J.q) return; const q = J.q, L = plan, w = L.w, h = L.h; drawFrame(g, 0, 0, w, h, { cut: [20, 12, 20, 12], steps: { top: [[20, 160, 7]], right: [[-150, -50, 6]], bottom: [[-140, -26, 6]], left: [[70, 130, 5]] }, lit: ['top0', 'right0', 'left0'], film: 0.78 });
    write(g, q.title, PAD, 32, 14, { colour: INK.hot }); cross(g, W0 - 25, 24, press(C, 'shut', W0 - 44, 5, 38, 38, 4, 3, { act: 'shut' }));
    for (const [t, y, ask] of L.words) write(g, t, PAD, y, ask ? L.S + 0.8 : L.S, { colour: ask ? '#ffffff' : INK.text, weight: ask ? 1.1 : 1 }); if (L.box) drawPic(g, onCard(q.pic), ...L.box);
    if (help) drawHelp(g, C, L.help);
    // four answers, their keys outside them (a thumb has no keys)
    const key = touch ? 0 : 22, bw = (W0 - 2 * PAD - 18 - 2 * key) / 2; q.answers.forEach((v, i) => {
      const x = PAD + key + (i % 2) * (bw + key + 18), y = L.answers + Math.floor(i / 2) * 50, bad = wrong.has(i), yes = won === i, hot = !bad && won < 0 && C.hit('ans:' + i, x, y, bw, 40, { answer: i }); if (!touch) write(g, String(i + 1), x - 9, y + 26, 12, { align: 'right', colour: bad ? INK.dim : INK.soft });
      if (yes) { g.beginPath(); outline(x - 2, y - 2, bw + 4, 44, { cut: [13, 0, 13, 0] }).forEach((p, j) => (j ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = 'rgba(190, 236, 255, 0.9)'; g.fill(); glow(g, 2.4, '#ffffff', 1.3); } else drawButton(g, x, y, bw, 40, bad ? 'off' : hot ? 'hot' : '');
      const n = String(v); write(g, n, x + bw / 2, y + 28, 17, { align: 'center', colour: yes ? '#06304f' : bad ? INK.dim : '#ffffff', weight: 1.1 }); if (bad) { const k = widthOf(n, 17) / 2 + 7; g.beginPath(); g.moveTo(x + bw / 2 - k, y + 32); g.lineTo(x + bw / 2 + k, y + 9); glow(g, 1.2, INK.soft, 0.4); } });          // (struck through on a slant: level, a 1 read as a plus sign)
    // what was wrong with the last one, in a line; and Help, which glows a little once it might be wanted
    const hw = 78, hx = W0 - PAD - hw - (touch ? 0 : 20), fy = L.foot + 2, near = !help && (picks > 0 || age > STUCK) && won < 0, hh = press(C, 'help', hx - 4, fy - 2, hw + 8, 38, 0, 2, { act: 'help' }), why = won >= 0 ? 'Yes!' : last >= 0 ? q.whys[last] || 'Not that one. Try again.' : ''; let S = 10.8, lines = flow(why, S, hx - PAD - 12); if (lines.length > 2) { S = 9.6; lines = flow(why, S, hx - PAD - 10); } lines.forEach((t, i) => write(g, t, PAD, fy + (lines.length > 1 ? 13 : 21) + i * S * 1.65, S, { colour: INK.hot }));
    if (near) { g.save(); g.beginPath(); outline(hx - 3, fy - 3, hw + 6, 38, { cut: [13, 0, 13, 0] }).forEach((p, j) => (j ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = 'rgba(110, 200, 255, 0.35)'; g.fill(); glow(g, 2.2, '#bfe9ff', 1.4); g.restore(); } drawButton(g, hx, fy, hw, 32, hh || help ? 'hot' : ''); write(g, 'Help', hx + hw / 2, fy + 22, 12.5, { align: 'center', colour: INK.hot }); if (!touch) write(g, 'H', hx + hw + 9, fy + 21, 11, { colour: INK.soft });
  }
  function drawHelp(g, C, B) {
    const H = help, X = B.x + 15; g.save(); drawFrame(g, B.x, B.y, B.w, B.h, { cut: [10, 10, 10, 10], steps: { top: [[-110, -34, 4]] }, lit: ['top0'], inner: 0, film: 0.34, line: 1.1, grid: 0 }); g.restore(); let y = B.y + 21;
    if (tell?.up) { tell.draw(g, C, B); cross(g, B.x + B.w - 18, B.y + 18, press(C, 'untell', B.x + B.w - 36, B.y + 1, 34, 34, 1, 3, { act: 'untell', tell: true })); return; }
    const n = H.i, s = parts[n], foot = tell ? FOOT : 0, mid = board(s) && H.k < s.parts, U = under(s, plan.two);
    for (let i = Math.max(0, n - LINES); i < n; i++) { const hot = C.hit('step:' + i, B.x + 4, y - 14, B.w - 40, 18, { step: i }); write(g, parts[i].sum, X, y, 10.8, { colour: hot ? '#ffffff' : INK.soft }); y += 18; }
    for (const t of flow(s.say, 10.8, B.tw - (n ? 0 : 22))) { write(g, t, X, y, 10.8, { colour: INK.text }); y += 18; } write(g, mid ? s.sum.replace(/= [^=]*$/, '= ?') : s.sum, X, y + 4, 13.5, { colour: '#ffffff', weight: 1.12 });
    // (the picture, pressed: the same as the arrow on)
    const nav = B.y + B.h - foot - NAV, py = nav - B.pic - 2, x = B.x + 8 + ARROW, w = B.w - 16 - 2 * ARROW; C.hit('pic', x, py, w, B.pic, { act: 'on' });
    if (H.tip && s.head) { let v = py + 20; write(g, 'In your head', x + 4, v, 10.8, { colour: INK.soft }); v += 22; for (const l of s.head.says) for (const t of flow(l, 11.4, w - 6)) { write(g, t, x + 4, v, 11.4, { colour: INK.text }); v += 19; } write(g, s.head.sum, x + 4, v + 6, 14, { colour: '#ffffff', weight: 1.12 }); }
    else { const h = B.pic - (U ? UNDER : 0), at = drawPic(g, s.pic, x, py, w, h, H.k); if (board(s) && s.says) beside(g, s.says[H.k - 1], at, py + h / 2 - 6, x + w - at); if (U) drawPic(g, U, B.x + 14, py + h + 2, B.w - 28, UNDER - 14); }
    // ── on and back, at its sides; which part this is, and how it is done in the head, under it ──
    const arrow = (id, side, on) => { if (!on) return; const cx = side < 0 ? B.x + 6 + ARROW / 2 : B.x + B.w - 6 - ARROW / 2, cy = py + (B.pic - (U && !H.tip ? UNDER : 0)) / 2, hot = press(C, id, cx - 16, cy - 24, 32, 48, 4, 0, { act: id }); g.beginPath(); outline(cx - 12, cy - 20, 24, 40, { cut: [7, 7, 7, 7] }).forEach((p, j) => (j ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = hot ? 'rgba(110, 200, 255, 0.5)' : 'rgba(40, 130, 200, 0.3)'; g.fill(); glow(g, 1, INK.line, 0.6); g.beginPath(); g.moveTo(cx - 4 * side, cy - 9); g.lineTo(cx + 5 * side, cy); g.lineTo(cx - 4 * side, cy + 9); glow(g, 2.2, '#ffffff', 0.9); };
    arrow('before', -1, n > 0 || (board(s) && H.k > 1)); arrow('on', 1, n < parts.length - 1 || mid); if (parts.length > 1) write(g, `Part ${n + 1} of ${parts.length}`, X, nav + 22, 10.8, { colour: INK.soft });
    if (s.head) { const bw = 124, bx = B.x + B.w - 12 - bw, hot = press(C, 'tip', bx, nav + 4, bw, 28, 0, 6, { act: 'tip' }); drawButton(g, bx, nav + 4, bw, 27, hot || H.tip ? 'hot' : ''); write(g, H.tip ? (board(s) ? 'On paper' : 'The picture') : '? In your head', bx + bw / 2, nav + 22, 10.4, { align: 'center', colour: INK.hot }); }
    if (tell) { const hot = press(C, 'tell', B.x + 6, B.y + B.h - foot - 6, B.w - 12, foot + 4, 0, 0, { act: 'tell', tell: true }); write(g, tell.line, X, B.y + B.h - 9, 9.5, { colour: hot ? '#ffffff' : INK.soft }); }
    cross(g, B.x + B.w - 18, B.y + 18, press(C, 'unhelp', B.x + B.w - 36, B.y + 1, 34, 34, 1, 3, { act: 'unhelp' }));
  }

  // ── the ring ── ticks lit as it fills, and in it the count, or the key to hold
  const F = { part: 0, ticks: 12, number: null, word: '', key: 'E', own: false, idle: 0 }, ring = new Panel({ w: 120, h: 120, depth: false, order: 51, items: false, draw: (g) => {
    const n = F.ticks, on = Math.floor(F.part * n + 1e-6), wide = 6.2832 / n, m = Math.min(0.055, wide * 0.14); g.beginPath(); g.arc(60, 60, 50, 0, 7); g.fillStyle = 'rgba(5, 26, 52, 0.5)'; g.fill(); g.beginPath(); g.arc(60, 60, 38, 0, 7); g.save(); g.globalAlpha = 0.45; glow(g, 0.9, INK.line, 0.4); g.restore();
    for (let i = 0; i < n; i++) { const a = i * wide - 1.5708, b = a + wide, k = Math.min(0.042, wide * 0.1); g.beginPath(); g.moveTo(60 + Math.cos(a + m) * 43, 60 + Math.sin(a + m) * 43); g.arc(60, 60, 50, a + m + k * 0.7, b - m); g.lineTo(60 + Math.cos(b - m - k) * 43, 60 + Math.sin(b - m - k) * 43); g.arc(60, 60, 43, b - m - k, a + m, true); g.closePath(); g.fillStyle = i < on ? 'rgba(150, 222, 255, 0.92)' : 'rgba(30, 100, 160, 0.35)'; g.fill(); if (i < on) glow(g, 0.8, '#bfe9ff', 1); }
    g.beginPath(); g.arc(60, 60, 55, -1.5708, -1.5708 + Math.min(0.9999, F.part) * 6.2832); glow(g, 1.8, '#e6f7ff', 1); if (F.number != null) { write(g, String(F.number), 60, F.word ? 67 : 69, 20, { align: 'center', colour: '#ffffff', weight: 1.1 }); if (F.word) write(g, F.word, 60, 82, 7.5, { align: 'center', colour: INK.soft }); } else write(g, touch ? 'Hold' : F.key, 60, touch ? 66 : 69, touch ? 15 : 24, { align: 'center', colour: '#ffffff', weight: 1.2 }); } }); parent.add(ring.group); ring.speed = 6;

  // ── answering ──
  const answer = (i) => { if (!J || !J.q || !card.want || won >= 0 || wrong.has(i) || J.q.answers[i] == null) return false; const right = J.q.answers[i] === J.q.right; tell?.fold(); picks++; tried.push(J.q.answers[i]); J.pick?.(i, { right, ms: Math.round(age * 1000), helped }); if (right) { won = i; wonT = YES; } else { wrong.add(i); last = i; } card.dirty = true; return true; };
  const stepTo = (i, k = 1) => { help.i = i; help.k = k; help.t = 0; help.tip = false; card.dirty = true; };
  // (on: the next line of a sum worked on paper, else the next part; back the same way, a part come back to standing finished)
  const go = (d) => { if (!help || won >= 0 || tell?.up) return false; const s = parts[help.i], k = help.k + d; if (board(s) && !help.tip && k >= 1 && k <= s.parts) { help.k = k; card.dirty = true; } else if (parts[help.i + d]) stepTo(help.i + d, d < 0 ? parts[help.i + d].parts : 1); else return false; return true; };
  const tipped = () => { if (!help || !parts[help.i].head || tell?.up) return false; help.tip = !help.tip; card.dirty = true; return true; };
  const toggle = (on = !help) => { if (!J || !J.q || !card.want || won >= 0 || !!help === on) return; help = on ? { i: 0, k: 1, t: 0, tip: false } : null; tell?.fold(); if (on) helped = true; const h = card.h; relay(); card.open = Math.min(card.open, 0.82, 1 - Math.pow(Math.max(0, 1 - h / card.h), 1 / 2.2)); };       // (it climbs from the height it had to its new one)
  // (put away in the moment after a right answer: it is answered all the same, and whoever put it away lets go of what that begins)
  function shut() { tell?.fold(); if (card.want) { card.show(false); help = null; const j = J; J = null; if (won < 0) j?.left?.(); else j?.done?.(); } else if (ring.want && !F.own) { ring.show(false); const j = J; J = null; j?.left?.(); } }
  const back = () => { if (tell?.fold()) return; if (help) toggle(false); else shut(); };
  function open(o) {
    J = { up: 1.4, wide: 0.1, ringUp: null, secs: 2, ...o }; wrong = new Set(); won = last = -1; age = picks = 0; tried = []; tell?.fold(); help = null; helped = false; parts = J.q ? partsOf(J.q) : []; if (J.q) { cardAt = J; ring.show(false); relay(); card.show(true); } else { ringAt = J; card.show(false); Object.assign(F, { part: 0, ticks: 12, number: null, word: '', own: false, idle: 0 }); ring.dirty = true; ring.show(true); }
  }

  // ── each frame ──
  const near = new THREE.Vector3();
  // (hung in the world at the thing, then moved over the screen until the whole of it is on it)
  function whole(C, camera, s, W, H, top, foot = 8) {
    near.copy(C.group.position).applyMatrix4(camera.matrixWorldInverse); if (near.z > -0.2) return; const hh = -near.z * Math.tan(camera.fov * Math.PI / 360), hw = hh * camera.aspect, m = 10 * 2 * hh / H, x = hw - (C.w / 2) * s - m, hi = hh - top * 2 * hh / H - (C.h / 2) * s - m * 0.6, lo = -hh + foot * 2 * hh / H + (C.h / 2) * s; if (Math.abs(near.x) > hw * 1.6) return;
    const nx = Math.max(-x, Math.min(x, near.x)), ny = hi < lo ? (hi + lo) / 2 : Math.max(lo, Math.min(hi, near.y)); C.group.position.addScaledVector(R.set(1, 0, 0).applyQuaternion(camera.quaternion), nx - near.x).addScaledVector(U.set(0, 1, 0).applyQuaternion(camera.quaternion), ny - near.y);
  }
  // (by thumb on a phone on its side it is never made so small to stand clear of you that an answer is under a thumb's 44 points or a word under 9: there it may cover some of you while you answer)
  const LEAST = 1.1;
  // (beside the thing and whoever works at it, over neither: how far from the thing's middle, level, the card's middle hangs; logic.js hangBeside. Right or left is settled as it opens, by where
  // they are going to stand, the view with them; then it keeps to that side, and moves on ahead of them if they walk under it)
  const C1 = new THREE.Vector3(), C2 = new THREE.Vector3();
  function besideAt(G, camera, s, dt) {
    const w = G.who?.() || null, t = Math.tan(camera.fov * Math.PI / 360) * camera.aspect, wide = card.w * s, inv = camera.matrixWorldInverse;
    const place = (sx, sz, side) => { C1.set(V.x - sx, V.y, V.z - sz).applyMatrix4(inv); const d = Math.max(0.3, -C1.z), x = C1.x; let a = x - G.wide, b = x + G.wide; if (w) { C2.set(w.x, w.y + 1, w.z).applyMatrix4(inv); if (C2.z < -0.4) { const k = d / -C2.z, m = C2.x * k; a = Math.min(a, m - 0.36 * k); b = Math.max(b, m + 0.36 * k); } } const o = hangBeside(a, b, wide, 30 * s, t * d - 10 * s, side); return { ...o, at: o.at - x }; };
    if (!G.side) G.side = (w && G.to ? place(G.to.x - w.x, G.to.z - w.z) : place(0, 0)).side; const o = place(0, 0, G.side), k = 1 - Math.exp(-dt * 7), fit = w ? o.fit : 1, at = o.at - (w ? 0 : G.side * wide / 2 * (o.fit - 1));
    G.fit = G.fit == null ? fit : G.fit + (fit - G.fit) * k; G.off = G.off == null ? at : G.off + (at - G.off) * k; return G.off;
  }
  // (the ring: V is where it is asked for, R the way to the right; eased, so that it never leaps from one side to the other)
  function ringAside(A, camera, s, dt) {
    C1.copy(V).applyMatrix4(camera.matrixWorldInverse); const d = Math.max(0.3, -C1.z), t = Math.tan(camera.fov * Math.PI / 360), w = K.you?.() || null; let who = null; if (w) { C2.set(w.x, w.y + 1.86, w.z).applyMatrix4(camera.matrixWorldInverse); if (C2.z < -0.4) { const k = d / -C2.z; who = { x: C2.x * k, wide: 0.42 * k, top: C2.y * k }; } }
    const o = ringBeside({ x: C1.x, y: C1.y, wide: A.wide || 0, r: 60 * s, who, most: t * camera.aspect * d - 74 * s, side: A.side || 0 }), k = A.side ? 1 - Math.exp(-dt * 9) : 1; A.side = o.side; A.x = A.x == null ? o.x - C1.x : A.x + (o.x - C1.x - A.x) * k; A.y = A.y == null ? o.up : A.y + (o.up - A.y) * k;
    // (through your own eyes, looking up or down at the work: still on the screen, and over what stands in its lower corners)
    const own = w ? 0 : Math.max(-0.25 * t * d, Math.min(t * d - 100 * s, C1.y)) - C1.y;
    ring.group.position.copy(V).addScaledVector(R, A.x).addScaledVector(U.set(0, 1, 0).applyQuaternion(camera.quaternion), A.y + own);
  }
  function update(dt, camera, { W, H, held = false, touch: t = false, top = 0, tall = W < 700, sway = 0 }) {
    if (t !== touch) { touch = t; card.dirty = ring.dirty = true; } const short = !tall && H < 480; if (short !== wideWay) { wideWay = short; if (J && J.q && card.want) relay(); }
    if (J && J.q && card.want) {
      const was = age; age += dt; if (was <= STUCK && age > STUCK) card.dirty = true;
      if (help && won < 0 && !tell?.up && !help.tip) { const H1 = help, s = parts[H1.i]; H1.t += dt; if (!board(s) && H1.k < s.parts && H1.t > partOf(s) + (H1.k === 1 ? Math.min(1.6, reading(s.say) * 0.5) : 0)) { H1.k++; H1.t = 0; card.dirty = true; } }
      if (won >= 0 && (wonT -= dt) <= 0) { const j = J; card.show(false); help = null; J = null; j.done?.(); }
    }
    const G = cardAt; if (G && card.group.visible) {
      V.set(G.at.x, G.at.y + G.up, G.at.z); const d = Math.max(0.9, camera.position.distanceTo(V)), full = 2 * d * Math.tan(camera.fov * Math.PI / 360), px = pxAt(camera, V, H), high = H - top - (tall ? 20 : 26); let s = Math.min(px * (short ? 1.3 : tall ? 1.4 : Math.max(1.18, 1.18 * Math.min(1.5, H / 800))), px * high / (card.h + 10), full * camera.aspect * (tall ? 0.965 : short ? 0.96 : 0.46) / (card.w + 8));
      R.set(1, 0, 0).applyQuaternion(camera.quaternion); U.set(0, 1, 0).applyQuaternion(camera.quaternion);
      if (tall) { camera.getWorldDirection(P).multiplyScalar(d).add(camera.position); card.group.position.copy(P).addScaledVector(U, full / 2 - (top + 12) * px - card.h / 2 * s); } else { const off = besideAt(G, camera, s, dt); s *= short && touch ? Math.max(G.fit, Math.min(1, LEAST * px / s)) : G.fit; card.group.position.copy(V).addScaledVector(R, off).addScaledVector(U, sway); }
      card.group.quaternion.copy(camera.quaternion); card.group.scale.setScalar(s); if (!tall) { whole(card, camera, s * (short ? 1 : 1.09), W, H, top); /* (a little more than its size: turned, its near edge comes out) */ if (!short) card.group.rotateY(-0.12 * G.side); }
    }
    if (J && !J.q && !F.own && ring.want) { const was = F.part; F.part = Math.max(0, Math.min(1, F.part + (held ? dt / J.secs : -dt * 0.9))); if (F.part !== was) ring.dirty = true; F.idle = held || F.part > 0 ? 0 : F.idle + dt; if (F.part >= 1) { const j = J; J = null; ring.show(false); j.done?.(); } else if (F.idle > 0.25) shut(); }
    const A = ringAt; if (A && ring.group.visible) { const up = typeof A.ringUp === 'function' ? A.ringUp() : A.ringUp; V.set(A.at.x, A.at.y + (up ?? A.up ?? 1.4), A.at.z); const s = pxAt(camera, V, H) * 1.05; R.set(1, 0, 0).applyQuaternion(camera.quaternion); ringAside(A, camera, s, dt); keepIn(ring, camera, s); ring.group.quaternion.copy(camera.quaternion); ring.group.scale.setScalar(s); }
    if (!card.want) card.dirty = false;                                     // (it folds away as it last was)
    card.update(dt); ring.update(dt);
  }
  const K = { card, ring, open, update, answer, shut, back, you: null, count(o) { ringAt = { ...o }; Object.assign(F, { part: 0, number: null, word: '', own: true }); ring.dirty = true; ring.show(true); }, fill(part, o) { F.part = Math.max(0, Math.min(1, part)); Object.assign(F, o); ring.dirty = true; }, ringOff() { ring.show(false); F.own = false; },
    help: () => toggle(), get tell() { return tell; }, set tell(t) { tell = t; if (J && J.q && card.want) relay(); }, get picked() { return tried.slice(); },
    click(r) { if (r.tell || r.note) tell?.act(r); else if (r.answer != null) answer(r.answer); else if (r.step != null) stepTo(r.step, parts[r.step].parts); else if (r.act === 'tip') tipped(); else if (r.act === 'before') go(-1); else if (r.act === 'help') toggle(); else if (r.act === 'unhelp') toggle(false); else if (r.act === 'on') go(1); else if (r.act === 'shut') shut(); },
    press(code) { if (!card.want) return false; const n = /^(?:Digit|Numpad)([1-4])$/.exec(code); if (n) { answer(+n[1] - 1); return true; } if (code === 'KeyH') { toggle(); return true; } if (code === 'ArrowRight' || code === 'ArrowLeft') { go(code === 'ArrowRight' ? 1 : -1); return !!help; } if (code === 'Slash') return tipped(); if (code === 'Escape') { back(); return true; } return false; },
    get isOpen() { return card.want > 0; }, get helping() { return !!help; }, get helpAt() { return help && { ...help, of: parts.length }; }, get parts() { return parts; }, get q() { return J && J.q; }, get part() { return F.part; }, get touch() { return touch; } };
  return K;
}
