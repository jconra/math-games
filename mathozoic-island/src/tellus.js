// WHAT THE GAME SENDS HOME, AND "TELL US" (a system: systems.js), as Pi Nebula and Mathwood Valley have them. The pieces are Mathwood's own, imported as they are, none copied: its feedback module
// (mathwood-valley/src/feedback.js: the random device id, never a name; the "share play data" switch; the posts to the same small server; nothing at all from a test rig's browser unless the address has
// ?fbsend), its note box, its switch and its words (mathwood-valley/src/ui/flag.js), its report of a question (helpplan.js reportOf), and the one hook every answer lands in (math/skill.js onRecord;
// counted.js brings this game's own questions there). Every post says game: 'mathozoic-island' (shared/gametag.js).
// WHAT IS SENT      question   the card's Help, at its foot: "Is this question confusing?", a note and Send: the question on the card, and the note
//                   tell       the page of settings, "Tell us": a note and Send, with where you are (note: the same, on a device that opened the game with ?maker)
//                   events     while the switch is on: the session, each answer (its kind of math, its point, right or not, how long), a level change, the first of each thing made, built, tamed and
//                              hatched and the message home (which thing, which day), and the frame rate once a minute
// NEVER a name: not a child's, not your partner's, not an animal's, not the base's. A question can have one of them in it ("Biscuit wants 6 berries"): `nameless` takes it out before it goes.
//   T.name, T.paint(g, P, { tall, touch, button }), T.size(tall, touch), T.opened(touch), T.away()      its page in the page of settings (setpage.js)
//   T.state()      what the module says of itself, for the rigs      ?fbsend, ?maker, ?maker=0: the module's own
import { FB } from '../../mathwood-valley/src/feedback.js';
import { useLook, menuRows, questionOf, sendQuestion, NO_NAMES, SHARE_LINE } from '../../mathwood-valley/src/ui/flag.js';
import { reportOf } from '../../mathwood-valley/src/helpplan.js';
import { onRecord, stats } from '../../mathwood-valley/src/math/skill.js';
import { count } from '../../labs/holo-ui/logic.js?v=9';
import { drawFrame, drawButton, glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write, wrap, fitted } from '../../labs/holo-ui/type.js?v=4';
import { RECIPES } from './rules_things.js?v=12';
import { KEY } from './save.js?v=18';
import { mathOf } from './counted.js?v=4';
import { stepOf } from './step.js?v=4';
import { makeNote } from './notebox.js?v=2';
import { tellPlaces } from './setplaces.js?v=4';

// ── plain: tests/tellus.test.mjs ──
// a name taken out of some words, wherever it stands as a word of its own; the longest first
export function nameless(text, names) { let s = String(text ?? ''); for (const n of [...new Set(names)].filter((n) => n && n.trim().length > 1).sort((a, b) => b.length - a.length)) s = s.replace(new RegExp(`(?<![\\p{L}\\p{N}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'giu'), '(a name)'); return s; }
// what is sent of the question on the card: flag.js questionOf adds the place and the quality. picked: the answers picked so far
export function cardInfo(q, picked = [], names = []) {
  if (!q) return null; const M = mathOf(q)?.[0], N = (t) => nameless(t, names); return { job: q.kind || null, text: N([q.title + ':', ...q.lines].join(' ')), choices: q.answers.map(String), right: String(q.right), picked: picked.map(String), strand: M?.strand ?? null, pct: M?.at ?? null, step: q.id || null, hint: N(q.help?.at(-1)?.say || '') || null };
}
// what the switch says it sends: the words of the other games, and what only this one sends
export const SENDS = SHARE_LINE.replace(/ No names\.$/, ' Also what is first made, built, tamed and hatched. No names.');
// THE FIRST of each thing: note(what, list of ids) -> those never seen before. For so many seconds of a save that has none of this yet, what is already there is only written down: it was made before
export function makeFirsts(had, quiet = 20) {
  const seen = {}; for (const [k, L] of Object.entries(had?.first || {})) if (Array.isArray(L)) seen[k] = new Set(L.map(String)); let left = had?.first ? 0 : quiet;
  return { tick(dt) { left = Math.max(0, left - dt); }, note(what, ids) { const S = seen[what] ||= new Set(), out = []; for (const id of new Set(ids)) if (id && !S.has(id)) { S.add(id); if (!left) out.push(id); } return out; }, /* (null while it is still only looking: shut in that time, it looks again) */ plain: () => (left ? null : Object.fromEntries(Object.entries(seen).map(([k, S]) => [k, [...S]]))) };
}
// which of the family's games it is, by when each was begun: a number, as the other games send one
export function numberOf(id, riders) { const i = (Array.isArray(riders) ? [...riders] : []).filter((p) => p && p.id).sort((a, b) => (a.made || 0) - (b.made || 0)).findIndex((p) => p.id === id); return i < 0 ? null : i + 1; }
export const MADE = [...new Set(RECIPES.map((r) => r.id))], IDLE = 60;          // (seconds with no question before a kind of work counts as put away)
const device = () => { try { const m = Math.min(screen.width, screen.height); return matchMedia('(pointer: coarse)').matches ? (m < 600 ? 'phone' : 'tablet') : 'computer'; } catch (e) { return 'unknown'; } };

export async function make(G) {
  const { carry, gather, me, governor } = G, ask = gather.ask, first = makeFirsts(G.had); let fps = 0, frames = 0, since = performance.now(), looked = 0, idle = 0, minute = performance.now(), P = null, touch = false;
  const tier = () => governor?.pinned || governor?.loadBand || null, list = () => { try { return G.isle.tame.list(); } catch (e) { return []; } }, job = () => ask.q?.kind || null, place = () => (G.of.home?.busy ? 'home' : G.base?.up ? 'above' : G.indoors(me.pos) ? 'lab' : 'island');
  const names = () => [G.who?.me?.name, G.who?.partner?.name, ...list().map((m) => m.called), ...Object.values(G.of.eggs?.log || {}).flatMap((q) => q.names || []), G.of.home?.S?.name].filter(Boolean);
  const rider = () => { try { return numberOf(G.player.id, JSON.parse(localStorage.getItem(KEY))?.riders); } catch (e) { return null; } };
  useLook({ cls: 'mifb', jobs: {}, thanks: 'Thanks!' }); FB.context = () => ({ job: job(), rider: rider(), tier: tier(), place: place(), state: place() === 'above' ? 'above' : 'play' }); onRecord(FB.recorded);
  FB.event('session', { device: device(), tier: tier(), w: innerWidth, h: innerHeight, maker: FB.maker() });
  const report = () => { const levels = {}; try { for (const s of stats(G.player)) levels[s.strand] = { pct: s.pct, placed: s.placed, answered: s.answered }; } catch (e) { /* (feedback never gets in the way) */ }
    return { levels, step: stepOf(G.player), place: place(), job: job(), tier: tier(), fps: Math.round(fps), device: device(), w: innerWidth, h: innerHeight, day: carry.needs?.day ?? null, risk: G.scare(), math: !!gather.math, spot: { x: Math.round(me.pos.x), z: Math.round(me.pos.z) } }; };

  // ── what was first made, built, tamed and hatched ── (looked for once a second: whoever makes a thing need not know of this)
  const told = (what, ids) => { const L = first.note(what, ids); for (const id of L) FB.event('first', { what, id, day: carry.needs?.day ?? null }); if (L.length) G.saved(); };
  function firsts() {
    const S = G.of.stations, H = G.of.home, E = G.of.eggs; told('made', MADE.filter((id) => count(carry.inv, id) > 0 || S?.boxes().some((c) => count(c.box, id) > 0))); const L = G.base?.plans?.all().filter((p) => p.built) || []; told('built', [...L.map((p) => `${p.look} fence`), ...(L.some((p) => p.gate) ? ['gate'] : []), ...(S?.recs ? [...S.recs.values()].filter((b) => b.built).map((b) => b.kind) : [])]);
    if (G.of.tame) told('tamed', list().filter((m) => m.tame && !m.egg).map((m) => m.kind)); if (E?.log) told('hatched', Object.keys(E.log)); if (H?.S) told('message', H.S.sent ? ['home'] : []);
  }

  // ── "Is this question confusing?", at the foot of the card's Help (labs/holo-ui/ask.js K.tell) ──
  const formOf = () => { const f = document.createElement('div'); f.dataset.bmfbForm = '1'; f.innerHTML = '<textarea maxlength="300" data-bmfb-type="1" aria-label="Is this question confusing?"></textarea><button type="button" data-bmfb-send="1">Send</button>'; return f; };
  // (held: the question as it was when the note was begun, of: the card it was on. Begun at one card and not sent, it is not another card's note)
  let held = null, of = null, sent = false, failed = false, mine = null; const about = () => cardInfo(ask.q, ask.picked, names()), redraw = () => { ask.card.dirty = true; };
  const note = () => { if (mine) return mine; const f = formOf(); mine = makeNote(f, redraw); mine.area.addEventListener('input', () => { sent = failed = false; if (!mine.text.trim()) held = of = null; else if (!held) { held = about(); of = ask.q; } }); f.querySelector('button').addEventListener('click', send); return mine; };
  // (an empty box sends the mark alone, as the other games' do)
  function send() { const info = held || about(); if (!info) return; let went = false; try { went = sendQuestion(reportOf({ q: questionOf(null, info), job: info.job, note: mine.text })); } catch (e) { /* */ } if (went === false && !FB.state().quiet) { failed = true; redraw(); return; } mine.clear(); mine.leave(); held = of = null; sent = true; failed = false; G.sounds.play('to hand'); redraw(); }
  const tell = ask.tell = { up: false, line: 'Is this question confusing?',
    act(r) { if (r.act === 'tell') { tell.up = true; sent = failed = false; note(); if (held && of !== ask.q) { mine.clear(); held = of = null; } if (!ask.touch) mine.press(); } else if (r.act === 'untell') tell.fold(); else if (r.act === 'note') mine.press(); else if (r.act === 'send') send(); redraw(); }, fold() { if (!tell.up) return false; tell.up = false; mine?.leave(); redraw(); return true; },
    draw(g, C, B) {
      const x = B.x + 15, w = B.w - 30, bh = ask.touch ? 38 : 32, bw = 84, y = B.y + 22, by = B.y + B.h - bh - 13; write(g, tell.line, x, y, 11.5, { colour: INK.hot }); note().draw(g, C, { x, y: y + 13, w, h: by - y - 50 }, { act: 'note', id: 'note', size: 12, empty: 'What is hard to understand?' }); write(g, NO_NAMES, x, by - 15, 9.5, { colour: INK.soft });
      drawButton(g, x, by, bw, bh, sent ? 'off' : C.hit('send', x, by, bw, bh, { act: 'send', tell: true }) ? 'hot' : ''); write(g, 'Send', x + bw / 2, by + bh / 2 + 5, 12.5, { align: 'center', colour: sent ? INK.dim : '#ffffff' }); const t = sent ? 'Sent, thank you!' : failed ? 'No connection just now.' + (mine.text.trim() ? ' Your note is still here.' : '') : 'The question is sent with it.'; write(g, t, x + bw + 12, by + bh / 2 + 4, fitted(t, 10, w - bw - 12), { colour: sent ? '#ffffff' : INK.text });
    } };

  // ── "Tell us", a page beside the settings ── (Mathwood's own rows, unseen: the box takes the letters, its Send and its switch are pressed for us, and its words are drawn)
  let rows = null, box = null; const lines = () => { P && (P.dirty = true); };
  function made() { if (rows) return rows; const [, form, share] = menuRows({ report }); form.hidden = false; share.hidden = true; document.body.append(share); box = makeNote(form, lines); rows = { form, share, what: form.querySelector('.bmfb-what'), send: form.querySelector('[data-bmfb-send]'), empty: box.area.placeholder }; new MutationObserver(lines).observe(rows.what, { childList: true, characterData: true, subtree: true }); return rows; }
  const T = {
    name: FB.maker() ? "Maker's note" : 'Tell us', size: (tall, t, low = null) => tellPlaces(tall, t, low).size, opened(t) { made(); if (!t) box.press(); }, away() { box?.leave(); }, get writing() { return !!box?.on; }, report, state: () => ({ ...FB.state(), job: job(), fps: Math.round(fps), first: first.plain() }), names, FB,
    paint(g, panel, { tall, touch: t, button, low = null }) {
      P = panel; const R = made(), Q = tellPlaces(tall, t, low), on = FB.sharing(), done = /thank/.test(R.what.textContent); box.draw(g, P, Q.note, { does: () => box.press(), size: 12.5, empty: R.empty }); write(g, NO_NAMES, Q.names.x, Q.names.y + 10, 10, { colour: INK.soft });
      button(g, 'send', 'Send', Q.send.x, Q.send.y, Q.send.w, Q.send.h, false, () => { const had = box.text.trim(); R.send.click(); if (had && !box.text.trim()) { box.leave(); G.sounds.play('to hand'); } P.dirty = true; }); wrap(R.what.textContent, 10.5, Q.what.w).slice(0, 2).forEach((s, i, L) => write(g, s, Q.what.x, Q.what.y + Q.what.h / 2 + 5 - (L.length - 1) * 9 + i * 18, 10.5, { colour: done ? '#ffffff' : INK.text }));
      wrap('Share play data to help make the game better', 11, Q.ask.w).slice(0, 2).forEach((s, i, L) => write(g, s, Q.ask.x, Q.ask.y + Q.ask.h - 10 - (L.length - 1 - i) * 18, 11, { colour: INK.soft })); const half = (Q.share.w - 6) / 2, turn = (v) => () => { if (FB.sharing() !== v) R.share.click(); G.sounds.play('to hand'); P.dirty = true; };
      button(g, 'share1', 'On', Q.share.x, Q.share.y, half, Q.share.h, on, turn(true)); button(g, 'share0', 'Off', Q.share.x + half + 6, Q.share.y, half, Q.share.h, !on, turn(false)); wrap(SENDS, 10.5, Q.about.w).forEach((s, i) => write(g, s, Q.about.x, Q.about.y + 10.5 + i * 17.5, 10.5, { colour: INK.text }));
    },
    plain: () => { const f = first.plain(); return { v: 1, ...(f ? { first: f } : {}) }; },
    step(dt) { count1(dt); }, above(dt) { count1(dt); },
  };
  function count1(dt) {
    frames++; const t = performance.now(); if (t - since >= 1000) { if (t - since < 4000) fps = frames * 1000 / (t - since); /* (longer: the page was away) */ frames = 0; since = t; } first.tick(dt); if ((looked -= dt) <= 0) { looked = 1; try { firsts(); } catch (e) { /* (feedback never gets in the way) */ } }
    if (t - minute >= 60000) { minute = t; if (!document.hidden && fps) FB.event('fps', { fps: Math.round(fps), tier: tier(), job: job() }); } idle = ask.isOpen ? 0 : idle + dt; if (idle > IDLE && FB.job()) FB.jobEnd(); if (tell.up && !ask.helping) tell.fold();
  }
  return T;
}
