// THE POWER BOARD: a sheet of light that stands up from the dead desk under the control room's window (labs/holo-ui: Panel, makeCone, ItemView). Left what makes power, right what can be switched on, each a figure
// with its number, and between them the lamps: one for each power that is made, lit when it is in use and dim when it is free. A press switches a thing on or off. Joined by power.js.
//   const D = makeBoard(G, P)     P: power.js's own object      D.open(), D.shut(), D.busy, D.changed() (draw it again), D.keys(), D.step(dt), D.draw(renderer), D.press(id)
// WHAT DOES NOT FIT says so in place of its switch ("Needs 2 more") and cannot be pressed on. What is sent from the radio desk (the wormhole's two) has no switch: "Ready", once the base makes enough for it, and pressed it says where to go. With the math on, the first thing switched on each time you come here asks one question about this very board
// (powersum.js ask), never the same twice in a day; with it off, or when all of today's are asked, it is just the switch.
// YOU STAND at the desk and see it through your own eyes while it is up, whatever your view was, and get your view back after. A step away puts it down, as Esc and its X do.
import * as THREE from 'three';
import { Panel, makeCone } from '../../labs/holo-ui/holo.js?v=10';
import { drawFrame, drawButton, glow, outline, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf, wrap as lines } from '../../labs/holo-ui/type.js?v=4';
import { lowOf, lowWords, SMALL } from '../../labs/holo-ui/low.js?v=5';
import { lamp } from './powerpics.js?v=7';
import { ask as askOf, alike, comma, inWatts, shown, needs } from './powersum.js?v=6';
import { POWER } from './rules_power.js?v=2';
import './powerlook.js?v=2';

// (the lab's plan, metres: the desk's edge and its top, where you stand at it, where the sheet stands, your partner's place)
const IN = new THREE.Vector3(), RT = new THREE.Vector3(), ASIDE = 0.18;
const DESK = { x: 0, z: 6.95, half: 1.15, top: 0.86 }, STAND = [0, 7.72], SHEET = [0, 1.5, 6.62], BESIDE = [-1.15, 8.35], NONE = { x: 0, y: 0, mag: 0 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), WALKS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'], ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];

export function makeBoard(G, P) {
  const { gather, view, input, me, camera, canvas, sounds } = G, L = G.building, V = new THREE.Vector3(), front = new THREE.Scene(), cone = makeCone({ depth: false, order: 40, soft: 0.8 });
  const at = (q) => L.at(V.set(...q)).clone(), facing = () => { const a = at([0, 0, 8]), b = at([0, 0, 6]); return Math.atan2(b.x - a.x, b.z - a.z); };
  let state = null, t = 0, wasOwn = false, still = 0, page = 0, pick = -1, asked = false, tall = false, low = null, mouse = null, hot = false, size = { W: 1280, H: 720 }, flash = new Map(), q = null, goT = 0, stuck = 0, lastP = [0, 0];

  // ── the sheet ── (order: under the question's card, which is drawn after it)
  const sheet = new Panel({ w: 960, h: 540, depth: false, order: 44, items: true, draw }); front.add(cone.group, sheet.group); sheet.speed = 2.2;
  const WAY = G.address?.get('board') || 'A', g0 = () => P.grade(), users = () => [...P.B.users.values()], PER = 8, pages = () => Math.max(1, Math.ceil(users().length / PER)), here = () => users().slice(page * PER, page * PER + PER);
  const say = (g, s, x, y, S, o) => write(g, String(s), x, y, S, o), words = (g, text, x, y, S, w, o = {}, most = 2) => { const L = lines(text, S, w).slice(0, most); L.forEach((s, i) => write(g, s, x, y + i * S * 1.5, S, o)); return L.length; };
  // (a number as it is said here: 3, or from the third grade on in watts)
  const num = (n) => shown(n, g0()), unit = () => (inWatts(g0()) ? ' watts' : '');
  function total(g, name, n, x, y, align = 'left', big = 25) { write(g, name, x, y, 11.5, { colour: INK.soft, align }); write(g, num(n), x, y + 31, big, { colour: '#ffffff', weight: 1.12, align }); if (unit()) write(g, 'watts', align === 'left' ? x + widthOf(num(n), big) + 9 : x, align === 'left' ? y + 31 : y + 47, 10.5, { colour: INK.soft, align }); }
  // the switch itself: a slot with its knob to the right, and lit, when it is on
  const shape = (g, x, y, w, h, cut) => { g.beginPath(); outline(x, y, w, h, { cut }).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); };
  function knob(g, x, y, w, h, on, waits, hot) { shape(g, x, y, w, h, 7); g.fillStyle = on ? 'rgba(255, 226, 150, 0.35)' : 'rgba(10, 44, 80, 0.7)'; g.fill(); glow(g, 1.1, on ? '#ffe9b0' : hot ? '#bfe9ff' : INK.line, 0.6); lamp(g, x + (on || waits ? w - 12.5 : 12.5), y + h / 2, 7.4, on); }
  function draw(g, S) {
    if (low) { across(g, S); return; } const B = P.B, w = S.w, h = S.h, items = [], list = here(); drawFrame(g, 0, 0, w, h, { cut: [24, 14, 24, 14], steps: { top: [[26, tall ? 150 : 236, 8]], right: [[-190, -60, 6]], bottom: [[-200, -40, 7]], left: [[90, 190, 5]] }, lit: ['top0', 'right0', 'left0'], film: 0.66 });
    { const x = w - 30, hot = S.hit('shut', w - 52, 6, 46, 44, { act: 'shut' }); g.beginPath(); g.moveTo(x - 7, 21); g.lineTo(x + 7, 35); g.moveTo(x + 7, 21); g.lineTo(x - 7, 35); glow(g, 1.4, hot ? '#ffffff' : INK.soft, 0.7); }
    const M = alike(B.makers), made = B.made, used = B.used, left = B.left;
    if (tall) {
      write(g, 'Power', 22, 36, 17, { colour: INK.hot }); total(g, 'Makes', made, 22, 66, 'left', 22); total(g, 'In use', used, w / 2 - 34, 66, 'left', 22); total(g, 'Free', left, w - 112, 66, 'left', 22);
      if (!M.length) words(g, NOTHING, 22, 150, 12, w - 44, { colour: INK.text }, 3); const mw = (w - 30) / Math.max(3, M.length); M.slice(0, 5).forEach((m, i) => { const x = 15 + mw * (i + 0.5), on = m.makes > 0; items.push({ key: 'm' + m.kind, id: lookOf(m.kind), x, y: 156, size: 40, dim: !on }); write(g, `${m.all > 1 ? m.all + ' × ' : ''}${num(on ? m.each : 0)}`, x, 201, 12, { align: 'center', colour: on ? '#ffffff' : INK.dim }); });
      lamps(g, 22, 214, w - 44, 62, made, used, 10, items); cells(g, S, items, list, 20, 292, (w - 40 - 10) / 2, ROW.tall, 10, 2, false);
    } else {
      write(g, 'Power', 34, 38, 18, { colour: INK.hot }); total(g, 'Makes', made, 34, 76); total(g, 'Free', left, 300, 76); total(g, 'In use', used, 486, 76);
      if (!M.length) words(g, NOTHING, 34, 150, 12.5, 220, { colour: INK.text }, 6);
      M.slice(0, 5).forEach((m, i) => { const step = Math.min(88, (h - 150) / Math.max(1, M.length)), y = 134 + i * step, on = m.makes > 0, note = [...B.makers.values()].find((q) => (q.kind || q.id) === m.kind && q.note && !q.makes)?.note; items.push({ key: 'm' + m.kind, id: lookOf(m.kind), x: 66, y: y + step * 0.42, size: 50, dim: !on }); write(g, m.name + (m.all > 1 ? 's' : ''), 108, y + step * 0.3, 12, { colour: on ? INK.text : INK.dim });
        write(g, on ? (m.all > 1 ? `${m.n} × ${num(m.each)} = ${num(m.makes)}` : num(m.makes)) : '0', 108, y + step * 0.3 + 22, 15, { colour: on ? '#ffffff' : INK.dim }); if (note && m.n < m.all) write(g, note, 108 + (on ? 0 : 24), y + step * 0.3 + (on ? 38 : 22), 10, { colour: INK.soft }); });
      for (const x of [276, 462]) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x, h - 30); g.save(); g.globalAlpha *= 0.4; glow(g, 0.8, INK.line, 0.3); g.restore(); }
      lamps(g, 292, 130, 156, h - 172, made, used, 5, items); cells(g, S, items, list, 486, 126, 212, wideRow(), 24, 2, !input.touch);
    }
    if (pages() > 1) { const n = pages(), x = w - (tall ? 118 : 150), y = tall ? h - 44 : h - 42, hot = S.hit('page', x - 6, y - 4, 104, 36, { act: 'page' }); drawButton(g, x, y, 92, 28, hot ? 'hot' : ''); write(g, `More ${page + 1}/${n}`, x + 46, y + 19, 11, { align: 'center', colour: INK.hot }); }
    S.items(items);
  }
  // ON A PHONE ON ITS SIDE (labs/holo-ui/low.js): the same three, as wide as the screen. What makes power on the left, the lamps, and the switches two and two, each as high as a thumb wants it
  function across(g, S) {
    const B = P.B, w = S.w, h = S.h, items = [], list = here(), M = alike(B.makers).slice(0, 5), made = B.made, A = Math.round(clamp(w * 0.225, 158, 200)), L = Math.round(clamp(w * 0.17, 112, 150)), X = 16 + A + L + 26, key = input.touch ? 0 : 14, top = 60;
    drawFrame(g, 0, 0, w, h, { cut: [16, 14, 16, 14], steps: { bottom: [[110, -110, 6]] }, lit: ['bottom0'], film: 0.72 }); { const x = w - 27, y = 27, hot = S.hit('shut', w - 54, 4, 52, 46, { act: 'shut' }); g.beginPath(); g.moveTo(x - 8, y - 8); g.lineTo(x + 8, y + 8); g.moveTo(x + 8, y - 8); g.lineTo(x - 8, y + 8); glow(g, 1.9, hot ? '#ffffff' : INK.hot, 0.9); }
    const head = (name, n, x, room) => { const a = widthOf(num(n), 20) + 7, by = unit() && a + widthOf('watts', SMALL) < room; write(g, name + (unit() && !by ? ', watts' : ''), x, 19, 11.5, { colour: INK.soft }); write(g, num(n), x, 48, 20, { colour: '#ffffff', weight: 1.12 }); if (by) write(g, 'watts', x + a, 48, SMALL, { colour: INK.soft }); }; head('Power made', made, 18, A - 10); head('Free', B.left, 16 + A + 8, L); head('In use', B.used, X + key, 200);
    if (!M.length) words(g, NOTHING, 18, 84, 12, A - 8, { colour: INK.text }, 9); const step = Math.min(70, (h - top - 18) / Math.max(1, M.length)); M.forEach((m, i) => {
      const y = top + i * step, on = m.makes > 0, many = m.all > 1, note = [...B.makers.values()].find((q) => (q.kind || q.id) === m.kind && q.note && !q.makes)?.note, name = m.name + (many ? 's' : ''), room = A - 60, fit = (t, z, least) => Math.max(least, Math.min(z, z * room / widthOf(t, z))); items.push({ key: 'm' + m.kind, id: lookOf(m.kind), x: 42, y: y + step * 0.46, z: 4, size: Math.min(38, step * 0.7), dim: !on }); const N = fitting(name, 11.5, room), two = N.lines.length > 1 ? 6 : 0; N.lines.slice(0, 2).forEach((s, j) => write(g, s, 66, y + step * 0.5 - 8 - two + j * 13, N.size, { colour: on ? INK.text : INK.dim }));
      const alone = !on && note && widthOf('0', 15) + 9 + widthOf(note, SMALL) > room, t = alone ? '' : on ? (many ? `${m.n} × ${num(m.each)} = ${num(m.makes)}` : num(m.makes)) : '0', a = write(g, t, 66, y + step * 0.5 + 12 + two, fit(t || '0', 15, 9.4), { colour: on ? '#ffffff' : INK.dim }); if (note && m.n < m.all) { if (on && !two && step >= 56) write(g, note, 66, y + step * 0.5 + 27, fit(note, SMALL, 9.4), { colour: INK.soft }); else if (!on) write(g, note, alone ? 66 : 66 + a + 9, y + step * 0.5 + 12, alone ? fit(note, SMALL, 9.4) : SMALL, { colour: INK.soft }); } });
    g.save(); g.globalAlpha *= 0.4; g.beginPath(); for (const x of [16 + A - 4, X - 12]) { g.moveTo(x, 18); g.lineTo(x, h - 24); } glow(g, 0.8, INK.line, 0.3); g.restore(); lamps(g, 16 + A + 4, top + 4, L, h - top - 26, made, B.used, 5, items);
    const gap = 7 + key, cw = (w - 16 - X - key - gap) / 2, ch = Math.min(82, (h - top - 16 - 3 * 7) / 4); list.forEach((u, i) => cell(g, S, items, u, i, X + key + (i % 2) * (cw + gap), top + Math.floor(i / 2) * (ch + 7), cw, ch, key)); if (pages() > 1) { const hot = S.hit('page', w - 156, 6, 96, 46, { act: 'page' }); drawButton(g, w - 154, 8, 92, 42, hot ? 'hot' : ''); write(g, `More ${page + 1}/${pages()}`, w - 108, 34, 12, { align: 'center', colour: INK.hot }); } S.items(items);
  }
  // (a name on one line if it can be read so, else on two)
  const fitting = (t, most, room) => { const z = Math.min(most, most * room / widthOf(t, most)); return z >= SMALL ? { size: z, lines: [t] } : lowWords(t, room); };
  function cell(g, S, items, u, i, x, y, w, h, key) {
    const F = Math.min(38, h * 0.56), fx = 29, tx = 56, on = P.on(u.id), waits = !on && P.wants(u.id), short = !on ? P.short(u.id) : 0, can = on || waits || !short, over = S.hit('u:' + i, x, y, w, h, { user: u.id }) || pick === i, blink = (flash.get(u.id) || 0) > 0, foot = y + h - 11;
    if (on) { const f = g.createLinearGradient(0, y + h, 0, y); f.addColorStop(0, 'rgba(255, 214, 120, 0.22)'); f.addColorStop(1, 'rgba(255, 214, 120, 0.03)'); shape(g, x, y, w, h, [10, 0, 10, 0]); g.fillStyle = f; g.fill(); } drawButton(g, x, y, w, h, over && can ? 'hot' : can ? '' : 'off'); if (key) write(g, String(i + 1), x - 5, y + h / 2 + 5, 11.5, { align: 'right', colour: can ? INK.soft : INK.dim });
    items.push({ key: 'u' + u.id, id: u.look || 'lab:battery', x: x + fx, y: y + 5 + F / 2, z: 5, size: F, hot: over && can, dim: !on }); const told = where(u, on, short, blink || over), N = fitting(told ? DESK_IS : u.name, 12, w - tx - 6), kw = w < 190 ? 40 : 46, kh = w < 190 ? 20 : 24, text = short && !waits && !/^tow/.test(q?.id) ? needs(short, g0()) : ''; N.lines.slice(0, 2).forEach((t, j) => write(g, t, x + tx, y + (h < 64 ? 16 : 19) + j * 14, N.size, { colour: told ? '#ffe9b0' : can ? INK.hot : INK.soft }));
    // (what it uses, under its figure: lamps up to six, else its number)
    if (u.uses <= 6 && !inWatts(g0())) for (let k = 0; k < u.uses; k++) { const row = Math.floor(k / 3), rows = Math.ceil(u.uses / 3), per = Math.min(3, u.uses - row * 3); lamp(g, x + fx + (k % 3 - (per - 1) / 2) * 13, foot - 2 - (rows - 1 - row) * 11, 4.6, on); } else write(g, num(u.uses), x + fx, foot + 3, Math.min(13, 13 * 48 / widthOf(num(u.uses), 13)), { align: 'center', colour: can ? '#ffffff' : INK.soft });
    if (short && !waits) { const room = w - tx - 8, z = Math.max(SMALL - 0.5, Math.min(11.5, 11.5 * room / Math.max(1, widthOf(text, 11.5)))); write(g, text, x + w - 9, foot + 2, z, { align: 'right', colour: blink ? '#ffffff' : INK.soft }); } else if (u.desk && !on) write(g, 'Ready', x + w - 9, foot + 2, 11.5, { align: 'right', colour: '#ffe9b0' }); else { if (waits) write(g, 'Waits', x + w - kw - 16, foot + 2, SMALL, { align: 'right', colour: INK.soft }); knob(g, x + w - kw - 8, y + h - kh - (w < 190 ? 5 : 7), kw, kh, on, waits, over); }
  }
  const DESK_IS = 'Radio desk, at the back', /* (the message and the way home have no switch here: looked at or pressed, they say where theirs is: in the machine room, whose door is in the hall behind it) */ where = (u, on, short, lit) => u.desk && !on && !short && lit, NOTHING = 'Nothing makes power yet. Build a hand crank, a water wheel or a solar panel.', lookOf = (kind) => P.B.makers.get([...P.B.makers.keys()].find((k) => (P.B.makers.get(k).kind || k) === kind))?.look || kind;
  // (how high a row of switches is, and with them the sheet: few things, bigger ones; a short sheet leaves more of the room to be seen)
  const ROW = { tall: 100 }, rows = () => Math.max(2, Math.ceil(Math.min(PER, users().length - page * PER) / 2)), wideRow = () => [0, 0, 128, 112, 92][rows()], high = (s) => (s ? 292 + rows() * (ROW.tall + 12) + (pages() > 1 ? 44 : 14) : Math.max(126 + rows() * (wideRow() + 12) + (pages() > 1 ? 44 : 18), 146 + Math.min(5, alike(P.B.makers).length) * 80));
  function lamps(g, x, y, w, h, made, used, per, items) {
    const n = Math.min(made, per * 12), R = Math.max(1, Math.ceil(n / per)), gap = per === 10 ? 0.5 : 0, step = Math.min(27, w / (per + gap), h / R), X = x + (w - (per - 1 + gap) * step) / 2, Y = y + step / 2;
    if (!n) { write(g, 'No power', x + w / 2, y + 30, 12, { align: 'center', colour: INK.dim }); return; }
    // (the other way, ?board=B: each thing that is on has its own lamps beside its figure, and the free ones stand below)
    if (WAY === 'B' && !tall && !low) { const L = users().filter((u) => P.on(u.id)), free = made - used, q = [...L.map((u) => [u, Math.min(u.uses, 20)]), ...(free > 0 ? [[null, Math.min(free, 20)]] : [])], H = q.reduce((t, [, m]) => t + Math.max(1, Math.ceil(m / 5)) + 0.45, 0), e = Math.min(24, h / Math.max(4, H)); let yy = y + 6; for (const [u, m] of q) { const R2 = Math.ceil(m / 5); if (u) items.push({ key: 'l' + u.id, id: u.look || 'lab:battery', x: x + 14, y: yy + R2 * e / 2, size: 30 }); else write(g, 'Free', x - 2, yy + e * 0.5 + 4, 9.5, { colour: INK.soft }); for (let i = 0; i < m; i++) lamp(g, x + 46 + (i % 5) * e * 0.96, yy + (Math.floor(i / 5) + 0.5) * e, e * 0.31, !!u); yy += (R2 + 0.45) * e; } return; }
    for (let i = 0; i < n; i++) { const c = i % per; lamp(g, X + (c + (per === 10 && c > 4 ? gap : 0)) * step, Y + Math.floor(i / per) * step, step * 0.31, i < used); }
  }
  function cells(g, S, items, list, x0, y0, w, h, gap, cols, keys) {
    const F = tall ? 48 : Math.min(62, h * 0.5), fx = tall ? 33 : 40, tx = tall ? 64 : 80; list.forEach((u, i) => {
      const x = x0 + (i % cols) * (w + gap), y = y0 + Math.floor(i / cols) * (h + 12), on = P.on(u.id), waits = !on && P.wants(u.id), short = !on ? P.short(u.id) : 0, can = on || waits || !short, over = S.hit('u:' + i, x, y, w, h, { user: u.id }) || pick === i, blink = (flash.get(u.id) || 0) > 0, by = y + h - 17;
      if (on) { const f = g.createLinearGradient(0, y + h, 0, y); f.addColorStop(0, 'rgba(255, 214, 120, 0.22)'); f.addColorStop(1, 'rgba(255, 214, 120, 0.03)'); shape(g, x, y, w, h, [12, 0, 12, 0]); g.fillStyle = f; g.fill(); }
      drawButton(g, x, y, w, h, over && can ? 'hot' : can ? '' : 'off'); if (keys) write(g, String(i + 1), x - 8, y + h / 2 + 5, 12, { align: 'right', colour: can ? INK.soft : INK.dim });
      items.push({ key: 'u' + u.id, id: u.look || 'lab:battery', x: x + fx, y: y + 10 + F / 2, size: F, hot: over && can, dim: !on }); const told = where(u, on, short, blink || over); words(g, told ? DESK_IS : u.name, x + tx, y + (tall ? 25 : 28), tall ? 11 : 12.5, w - tx - 8, { colour: told ? '#ffe9b0' : can ? INK.hot : INK.soft });
      // (what it uses, under its figure: as many lamps as the ones between, up to six, else its number)
      if (u.uses <= 6 && !inWatts(g0())) { const per = Math.min(4, u.uses), d = tall ? 12 : 14; for (let k = 0; k < u.uses; k++) lamp(g, x + fx + (k % 4 - (per - 1) / 2) * d, by - 1 - (u.uses > 4 ? 6 - Math.floor(k / 4) * 12 : 0), tall ? 4.4 : 5.2, on); } else write(g, num(u.uses), x + fx, by + 5, tall ? 12.5 : 14.5, { align: 'center', colour: can ? '#ffffff' : INK.soft });
      if (short && !waits) { const t = /^tow/.test(q?.id) ? '' : needs(short, g0()) /* (not while that very number is what the card asks) */, k = Math.min(1, (w - tx - 10) / widthOf(t, tall ? 10.5 : 11.5)); write(g, t, x + w - 12, by + 4, (tall ? 10.5 : 11.5) * k, { align: 'right', colour: blink ? '#ffffff' : INK.soft }); } else if (u.desk && !on) write(g, 'Ready', x + w - 12, by + 4, tall ? 10.5 : 11.5, { align: 'right', colour: '#ffe9b0' }); else { const kw = tall ? 42 : 50; if (waits) write(g, 'Waits', x + w - kw - 20, by + 4, 10, { align: 'right', colour: INK.soft }); knob(g, x + w - kw - 12, y + h - 36, kw, 25, on, waits, over); }
    });
  }

  // ── where it stands, and how big ── across the most of the screen that is left clear round it
  function place() {
    const s = camera.aspect < 0.9, c = at(SHEET), A = G.carry.A, Z = s ? null : lowOf(A.W, A.H, { top: 0, high: 364 }), wide = Z ? Z.w : s ? 400 : 960, h = Z ? Z.h : high(s); if (!!Z !== !!low) sheet.dirty = true; low = Z; if (s !== tall || sheet.w !== wide || sheet.h !== h) { tall = s; sheet.size(wide, h); sheet.dirty = true; } const d = 1.1, Hv = 2 * d * Math.tan(camera.fov * Math.PI / 360), k = Math.min(Hv * camera.aspect * 0.93 / (sheet.w + 20), Hv * 0.86 / ((s ? 742 : 540) + 20)), e = low && clamp(camera.position.distanceTo(c), 0.9, 1.25);
    sheet.group.position.copy(c); sheet.group.rotation.set(-Math.atan2(me.pos.y + 1.62 - c.y, d), facing() + Math.PI, 0, 'YXZ'); sheet.group.scale.setScalar(low ? 2 * e * Math.tan(camera.fov * Math.PI / 360) * low.k / A.H : k);
    // (on an upright phone it is as wide as the screen: a step beside the middle of the desk, and its right edge was off it. So far it is moved to where you look from, and no farther: it hangs over the desk)
    if (s) { IN.copy(c).applyMatrix4(camera.matrixWorldInverse); const half = -IN.z * Math.tan(camera.fov * Math.PI / 360) * camera.aspect, room = Math.max(0, half - sheet.w / 2 * k - 0.01); sheet.group.position.addScaledVector(RT.set(1, 0, 0).applyQuaternion(camera.quaternion).setY(0), clamp(clamp(IN.x, -room, room) - IN.x, -ASIDE, ASIDE)); }
    sheet.group.updateMatrixWorld(true); cone.set?.(at([DESK.x, DESK.top, DESK.z - 0.12]), sheet); cone.group.visible = sheet.group.visible;
  }

  // ── up and down ──
  function open() { if (state) return true; if (gather.ask.isOpen || G.carry.open) return false; state = 'go'; goT = stuck = still = 0; lastP = [me.pos.x, me.pos.z]; wasOwn = view.own; asked = false; page = 0; pick = -1; return true; }
  function up() { state = 'up'; t = 0; view.fixed = true; view.turnTo(true); sheet.show(true); sheet.dirty = true; sounds.play('plan opens', { at: at([0, 1, 6.7]) }); }
  function shut() { if (!state) return; const was = state; state = null; if (q) { q = null; gather.ask.shut(); } if (was === 'up') { sheet.show(false); sounds.play('plan shuts', { at: at([0, 1, 6.7]) }); view.fixed = false; if (view.own !== wasOwn) view.turnTo(wasOwn); } canvas.style.cursor = ''; hot = false; }
  function press(id) {
    if (state !== 'up' || q) return; const u = P.B.users.get(id); if (!u) return; const here = at([DESK.x, 1, DESK.z]);
    if (P.on(id) || P.wants(id)) { sounds.play('switch', { at: here }); P.want(id, false); return; }
    if (P.short(id)) { flash.set(id, 1.4); sheet.dirty = true; sounds.play('full'); return; } if (u.desk) { sounds.play('switch', { at: here }); flash.set(id, 4); sheet.dirty = true; return; }
    const Q = gather.math && !asked ? askOf(P.B, id, { grade: g0(), seen: P.seen }) : null; asked = true; const go = () => { sounds.play('switch', { at: here }); P.want(id, true); }; if (!Q) { go(); return; }
    // (the card hangs over the board's right side, or on a phone over the switches: what makes the power and the lamps stay in sight, for they are what is asked about)
    q = Q; sheet.dirty = true; sounds.play('card opens'); const a = tall ? at([0, 0, SHEET[2] + 0.12]) : at([0.12, 0, SHEET[2] + 0.12]); G.saved(); gather.ask.open({ at: { x: a.x, y: a.y, z: a.z }, up: tall ? 1.36 : 1.5, wide: 0, who: () => null, to: null, q: Q, pick: (i, how) => sounds.play(how.right ? 'right' : 'wrong'), left: () => { sounds.play('card shuts'); sheet.dirty = true; if (q === Q) q = null; asked = false; }, done: () => { sounds.play('card shuts'); if (q !== Q) return; q = null; go(); } });
  }
  function click(r) { if (!r) return; if (r.act === 'shut') shut(); else if (r.act === 'page') { page = (page + 1) % pages(); pick = -1; sheet.dirty = true; } else if (r.user) press(r.user); }

  // ── the pointer ── (carry.pressed is asked first for every press on the picture: this one stands before it, as craft.js's does)
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), meet = (x, y) => { ndc.set(x / size.W * 2 - 1, 1 - y / size.H * 2); ray.setFromCamera(ndc, camera); return sheet.meet(ray); };
  const pressed = G.carry.pressed; G.carry.pressed = (x, y, touch) => { if (state !== 'up') return pressed(x, y, touch); if (q) return gather.pressed(x, y, touch); const m = meet(x, y); if (m) click(sheet.at(m.x, m.y, touch ? 5 : 0)); return true; };
  canvas.addEventListener('pointermove', (e) => { mouse = e.pointerType === 'touch' ? null : e; }); canvas.addEventListener('pointerleave', () => { mouse = null; });
  function hover() { const b = canvas.getBoundingClientRect(); size = { W: b.width, H: b.height }; if (q || !mouse || mouse.buttons) { sheet.setHot(null); return; } const m = meet(mouse.clientX - b.left, mouse.clientY - b.top), r = m && sheet.at(m.x, m.y); sheet.setHot(r ? r.id : null); if (r) pick = -1; if (!!r !== hot) { hot = !!r; canvas.style.cursor = hot ? 'pointer' : ''; } }

  // ── the one sign, E, how you are walked, your partner ── (gather.js `more`)
  const D = {
    use(it) { open(); }, here(p, out) { if (state || !G.inRoom(p)) return; const c = at([DESK.x, 0, DESK.z]); out.push({ kind: 'power', id: 'power', x: c.x, z: c.z, r: 0.12, heading: facing() + Math.PI / 2, half: DESK.half, reach: POWER.board.reach, last: 0.3, use: true, by: D }); },
    sign(it, S) { S.text = 'Power'; S.at = at([DESK.x, 1.28, DESK.z - 0.1]); return S; }, get busy() { return !!state; },
    before(dt, o, push) {
      if (!state) return null; const arrows = ARROWS.some((c) => input.held(c)) && !WALKS.some((c) => input.held(c)); if (G.carry.open || (push && !(arrows && state === 'up') && (state === 'up' ? t > 0.25 : goT > 0.25))) { shut(); return o; }
      const [x, z] = (() => { const c = at([STAND[0], 0, STAND[1]]); return [c.x, c.z]; })(), dx = x - me.pos.x, dz = z - me.pos.z, d = Math.hypot(dx, dz), yaw = facing();
      if (state === 'go') { goT += dt; stuck = Math.hypot(me.pos.x - lastP[0], me.pos.z - lastP[1]) > 0.05 ? ((lastP = [me.pos.x, me.pos.z]), 0) : stuck + dt; if (d > 0.09 && stuck < 0.6 && goT < 4) return { ...o, move: { x: 0, y: 1, mag: clamp((0.25 + d * 2.4) / 2, 0.12, 0.75) }, run: false, yaw: Math.atan2(dx, dz) }; still = me.speed < 0.15 ? still + dt : 0; if (still > 0.12 && Math.abs(wrap(yaw - me.heading)) < 0.5) up(); return { ...o, move: NONE, run: false, yaw, face: yaw }; }
      return { ...o, move: NONE, run: false, yaw, face: yaw };
    },
    update() {}, mate() { if (state !== 'up') return null; const to = at([BESIDE[0], 0, BESIDE[1]]), c = at(SHEET), pt = G.partner.pos, d = Math.hypot(to.x - pt.x, to.z - pt.z), face = Math.atan2(c.x - pt.x, c.z - pt.z); return d > 0.3 ? { to: [to.x, to.z], v: Math.min(1.8, 0.4 + d * 1.3), face, look: d > 1 ? null : c } : { to: null, v: 0, face, look: c }; },
    // ── each frame ──
    get isUp() { return state === 'up'; }, get page() { return !!low && state === 'up'; } /* (the round buttons would lie on its switches: gather.js) */, sheet, open, shut, press, changed() { sheet.dirty = true; }, get asks() { return q; },
    keys() {
      if (state !== 'up' || q) return; for (let i = 0; i < PER; i++) if (input.tap('Digit' + (i + 1)) || input.tap('Numpad' + (i + 1))) { const u = here()[i]; if (u) press(u.id); }
      const n = here().length, move = (d) => { pick = pick < 0 ? 0 : clamp(pick + d, 0, n - 1); sheet.dirty = true; }; if (input.tap('ArrowRight')) move(1); if (input.tap('ArrowLeft')) move(-1); if (input.tap('ArrowDown')) move(2); if (input.tap('ArrowUp')) move(-2);
      if (input.tap('KeyE') || input.tap('Enter') || input.tap('Space')) { const u = here()[pick]; if (u) press(u.id); } if (input.tap('KeyV')) { /* (your own eyes while it is up) */ } if (input.tap('Escape')) shut();
    },
    step(dt) {
      if (state === 'up') { t += dt; const yaw = facing(), k = 1 - Math.exp(-dt * 9), c = at(SHEET), e = camera.position, want = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z)); view.yaw += wrap(yaw - view.yaw) * k; view.pitch += (want - view.pitch) * k; hover(); }
      for (const [id, v] of flash) { const n = v - dt; if (n <= 0) { flash.delete(id); sheet.dirty = true; } else flash.set(id, n); } if (sheet.group.visible || state === 'up') place(); sheet.update(dt); cone.group.visible = sheet.group.visible; cone.update?.(dt); if (cone.u) cone.u.uOpen.value = sheet.u.uOpen.value;
      // (while the question is up the board behind it is dimmer)
      const a = q ? 0.5 : 1; sheet.alpha += (a - sheet.alpha) * (1 - Math.exp(-dt * 8));
    },
    draw(r) { if (!sheet.group.visible) return; const auto = r.autoClear; r.autoClear = false; r.clearDepth(); r.render(front, camera); r.autoClear = auto; if (q || gather.ask.card.group.visible) gather.draw(r); },
  };
  gather.more.push(D); return D;
}
