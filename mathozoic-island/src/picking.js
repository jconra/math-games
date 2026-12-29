// UP TO SOMEONE AT THE TABLE, AND BACK: the view while the slides are up (it never cuts: from seat to seat it goes through nobody), and what a key, the mouse and a thumb do on the
// two slides that ask who you are and who is with you. The rules of picking are pick.js's, the page on the screen pickpaint.js's, where the view stands closeup.js's, the people
// table.js's; start.js owns the picture and calls this each frame. The game's maker: "you could click on a left and right arrow or click on a different person and it would zoom up
// on them and the projector screen would have customization options on it".
//   const G = makePicking({ P, deck, camera, matrix, heading, next, back, heard })     next(), back(): on to the next slide, back to the one before; heard(name, o): a sound of sounds.js
//   G.table (table.js, once it is asked for; false: there will be nobody, a file did not come: the choice goes on by the pictures), G.whole (true once the whole room can be seen: until then
//   the view stays on its seat), G.tags (nametags.js, once it is there: the names over their heads)
//   G.view(dt, W, H)    the camera, for this frame       G.moving, G.beside: the one on the page is seen beside the screen      G.quiet: seconds since anybody pressed anything here
//   G.there             the one offered is at the table, and the view has all but come to them: only then does a press take them (nobody is ever picked unseen)
//   G.key(e), G.press(place), G.tap(o, d), G.over(place, o, d): true if it was for these slides       G.state(): what the page needs of it
import * as THREE from 'three';
import { viewOf, viewOfAll, wayTo, screenFrom, fromSeat, turnOf, leansBack, LOOKS_BEST, clamp } from './closeup.js?v=4';
import { CAST } from './cast.js?v=8';
import { PICTURE } from './screen.js?v=2';
// seconds a way takes: at least, more for each metre, at most; quiet: nobody has pressed anything for so long before the view goes anywhere by itself; lamps: how bright the room's
// lamps are while its people are looked at, and for the slides (oneroom.js LOW); seen: so much of the way there, and who is there has been seen
export const GOES = { least: 0.85, metre: 0.3, most: 1.9, quiet: 0.8, lamps: [0.86, 0.56], seen: 0.6 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export function makePicking({ P, rules, deck, camera, matrix, seat, next, back, keys = true, heard = () => {} }) {
  const turnBy = new THREE.Quaternion().setFromRotationMatrix(matrix), E = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), w3 = new THREE.Vector3(), eyeW = new THREE.Vector3(), screenAt = new THREE.Vector3((PICTURE.x[0] + PICTURE.x[1]) / 2, (PICTURE.y[0] + PICTURE.y[1]) / 2, PICTURE.z).applyMatrix4(matrix);
  let cur = null, now = null, go = null, asked = '', W = 0, H = 0, quiet = 9, lamps = GOES.lamps[1], tab = 'hair', typing = null, usesKeys = keys, clock = 0;
  const T = () => G.table, here = (id) => !!T()?.here(id), can = () => G.whole && !!T(), heads = (...no) => T().posts(...no).map((o) => (o.id ? { ...o, head: leansBack(CAST[o.id], o.head, o.faces) } : o)), body = (id) => { const { head, faces } = heads().find((o) => o.id === id); return { head, faces }; };
  // where the view should be, by the slide that is up and by who is there; null: where it is
  function wanted(asp) {
    const S = deck.slide, up = asp < 1, me = P.who.me;
    // (held upright the window has no room for everyone: straight up to the one who is offered)
    if (S.picks) { if (!can()) return cur ? null : seen('seat', () => screenFrom(seat, asp)); if (up && !P.near && here(P.id)) { if (quiet < GOES.quiet) return null; P.go(P.id, { chosen: false }); }
      // (the table with everyone, from the moment the one who is offered sits there: the others are seen coming)
      if (P.near) return here(P.id) ? nearTo(P.id, asp) : null; return here(P.id) ? seen('all', () => { const all = heads(); return viewOfAll({ heads: rules.pick.map((id) => all.find((o) => o.id === id).head), aspect: asp }); }) : null; }
    // (several islands kept, and the window held upright: near enough to the cards to read them; they lie in the middle of the sheet then, gamespaint.js)
    if (S.games && up && G.cards) return seen('cards', () => screenFrom(seat, asp, G.cards), null, 'sam');
    // (the slides after them are watched from your own chair, through your own eyes)
    if (S.id === 'title' || !can() || !here(me) || (me === 'sam' && cur?.key === 'seat')) return seen('seat', () => screenFrom(seat, asp)); return chairOf(me, asp);
  }
  let memo = {}; const seen = (key, make, near = null, own = null) => { const k = key + (W / H).toFixed(2); return memo[k] ||= { key, near, own: own || (key === 'seat' ? 'sam' : null), ...make() }; };
  const nearTo = (id, asp) => seen('near ' + id, () => { const who = body(id), V = viewOf({ who, others: heads(id), aspect: asp }); return V ? { ...V, turn: turnOf(who, V.eye, asp < 1 ? LOOKS_BEST.further : undefined) } : viewOfAll({ heads: [who.head], aspect: asp }); }, id);
  const chairOf = (id, asp) => seen('chair ' + id, () => (CAST[id].seat === 7 ? screenFrom(seat, asp) : fromSeat({ who: body(id), others: heads(id), aspect: asp })), null, id);
  const put = (V) => { camera.position.copy(w3.fromArray(V.eye).applyMatrix4(matrix)); E.set(V.pitch, -V.yaw, 0); camera.quaternion.copy(turnBy).multiply(q.setFromEuler(E)); camera.fov = V.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };
  const state = (V) => ({ eye: [...V.eye], yaw: V.yaw, pitch: V.pitch, fov: V.fov }), G = {
    table: null, whole: false, get moving() { return !!go; }, get beside() { return !!cur?.near && cur.near === P.id; }, get lamps() { return lamps; }, get at() { return cur?.key; }, get eye() { return now.eye; }, get quiet() { return quiet; },
    get there() { if (G.table === false) return true; if (!T() || !here(P.id) || !cur) return false; const at = P.near ? cur.near === P.id : cur.key === 'all' || (W < H && !!cur.near); return at && (!go || go.t > go.secs * GOES.seen); }, get own() { return cur?.own || null; }, P,
    view(dt, w, h) {
      quiet += dt; clock += dt; const resized = w !== W || h !== H; W = w; H = h; if (resized) memo = {}; sync(); const to = wanted(w / h), sig = [deck.i, P.id, P.near].join();
      // (by a press, at once; by itself, as people come to the table, only when nobody is just pressing something)
      if (resized && cur) { if (to) { cur = to; now = state(cur); go = null; } } else if (to && to !== cur && (!cur || sig !== asked || quiet >= GOES.quiet)) {
        if (!cur) now = state(to); else {
          // (a new way from wherever it is and however fast it goes: the speed it had is let run out)
          const own = [cur.own, to.own], posts = T() ? heads(...own.filter(Boolean)) : [], way = wayTo(now.eye, to.eye, posts), secs = clamp(GOES.least + way.long * GOES.metre, GOES.least, GOES.most); go = { t: 0, secs, way, from: state(now), to, had: go?.v || [0, 0, 0, 0, 0, 0] }; if (deck.slide.picks && (to.near || cur.near)) heard('looks over', { k: to.near ? 1 : 0.6 });
        } cur = to;
      }
      asked = sig;
      if (go) {
        go.t += dt; const k = ease(Math.min(1, go.t / go.secs)), L = go.t * Math.exp(-go.t / 0.16), a = go.from, b = go.to, was = now, e = go.way.at(k), h6 = go.had, n = { eye: e.map((x, i) => x + h6[i] * L), yaw: a.yaw + wrap(b.yaw - a.yaw) * k + h6[3] * L, pitch: a.pitch + (b.pitch - a.pitch) * k + h6[4] * L, fov: a.fov + (b.fov - a.fov) * k + h6[5] * L };
        if (dt > 0) go.v = [...n.eye.map((x, i) => (x - was.eye[i]) / dt), wrap(n.yaw - was.yaw) / dt, (n.pitch - was.pitch) / dt, (n.fov - was.fov) / dt]; now = n; if (go.t >= go.secs) { now = state(b); go = null; }
      }
      put(now); const l = GOES.lamps[deck.slide.picks && cur.key !== 'seat' ? 0 : 1]; lamps += Math.sign(l - lamps) * Math.min(Math.abs(l - lamps), dt * 0.5);
      if (T()) { T().lamps = lamps; eyeW.copy(camera.position); T().step(dt, { eye: eyeW, hide: (id) => id === cur.own || !!cur.out?.includes(id), at: looksAt, turn: (id) => (cur.near === id && cur.turn) || 0 }); }
      G.tags?.step(dt, { P, view: now, rest: cur, W, H, faces: () => heads().filter((o) => o.id).map((o) => o.head), strangers: () => heads().filter((o) => o.id && !P.rules.pick.includes(o.id)).map((o) => o.head), on: !!deck.slide.picks && cur.key === 'all' && !P.near && (!go || go.t > go.secs * 0.5), head: (id) => (T().head(id) ? body(id).head : null) });
      // (the views of everyone there are worked out before they are asked for, one a picture, while nothing else goes on: some take a few hundredths of a second)
      if (!go && quiet > 0.4 && can()) for (const id of [...rules.pick, 'chairs']) { const n = Object.keys(memo).length; if (id === 'chairs') rules.pick.find((q) => here(q) && (chairOf(q, w / h), Object.keys(memo).length > n)); else if (here(id)) nearTo(id, w / h); if (Object.keys(memo).length > n) break; }
    },
    state: () => ({ P, beside: G.beside, there: P.near || G.there, coming: G.table !== false && !(T() && here(P.id)), tall: W < H, typing, tab, keys: usesKeys }),
    key(e) {
      sync(); quiet = 0; usesKeys = true; const k = e.code, D = /^(?:Digit|Numpad)([1-9])$/.exec(k), d = e.shiftKey ? -1 : 1; if (e.repeat) return /^(Arrow|Space|Enter)/.test(k);
      if (P.page === 'names') { if (D) { const n = P.names()[D[1] - 1]; if (n) P.name(n); } else if (/^\p{L}$/u.test(e.key)) type(e.key); /* (at a desk a name is simply typed: its first letter opens the box) */ else if (/^(Escape|Backspace|Space|Enter|NumpadEnter)$/.test(k)) P.out(); else { if (/^(Dead|Process)$/.test(e.key)) type(); return false; } return true; }
      if (/^(Space|Enter|NumpadEnter|PageDown)$/.test(k)) take(); else if (/^(Backspace|PageUp|Escape)$/.test(k)) out(); else if (T() && !here(P.id)) return true;      // (nobody to be seen yet: the keys wait for them)
      else if (/^(ArrowRight|KeyD)$/.test(k)) P.step(1); else if (/^(ArrowLeft|KeyA)$/.test(k)) P.step(-1); else if (/^(ArrowUp|KeyW)$/.test(k)) { if (!P.near) P.go(P.id); } else if (/^(ArrowDown|KeyS)$/.test(k)) { if (P.near && W >= H) P.out(); }
      else if (D) { const id = P.list()[D[1] - 1]; if (id) P.go(id); } else if (k === 'KeyC') dress('tone', d); else if (k === 'KeyF') dress('head', d); else if (k === 'KeyH') dress('hair', d); else if (k === 'KeyV') dress('tint', d); else if (k === 'KeyN') { if (!P.near) P.go(P.id); P.openNames(); } else return false; return true;
    },
    press(k) {
      sync(); quiet = 0; if (k === 'back') out(); else if (k === 'take') take(); else if (k === 'names') P.openNames(); else if (k === 'box') type(); else if (k === 'done') finish(true); else if (k.go) P.go(k.go); else if (k.name) { finish(false); P.name(k.name); } else if ('tone' in k) { if (P.tone(k.tone)) worn(); } else if ('tint' in k) { if (P.tint(k.tint)) worn(); } else if (k.tab) { tab = k.tab; P.version++; } else if (k.set) { if (P.set(k.set, k.to)) worn(); }
    },
    // (a person in the picture clicked or tapped)
    who(o, d) { const id = G.tags?.hit(o, d) || T()?.hit(o, d); return id && P.list().includes(id) ? id : null; }, tap(o, d) { quiet = 0; const id = G.who(o, d); if (id && P.page !== 'names') P.go(id); return !!id; },
    pick(id) { sync(); if (!P.go(id, { up: false })) return false; take(true); return true; }, step(d) { quiet = 0; P.step(d); }, thumb(on) { usesKeys = !on; }, close() { finish(false); box?.remove(); box = null; },
  };
  const sync = () => { if (deck.slide.picks) P.begin(deck.slide.picks); }, out = () => { if (typing != null) return finish(false); if ((P.page === 'one' && W < H && can()) || !P.out()) { back(); sync(); } }, take = (sure = false) => { if (!sure && !G.there) return; if (P.page === 'names') P.out(); next(); sync(); };
  const worn = () => { heard('tick'); return T()?.wear(P.id); }, dress = (what, d) => { if (!P.near) P.go(P.id); tab = what === 'tint' ? 'hair' : what; P.change(what, d); worn(); };
  // ── the name typed ── the box on the screen is a picture: a field of the page's own, that nobody sees, takes the letters; it is given them only by a press on that box, or by the first letter typed on a keyboard
  let box = null; function type(first = '') {
    if (!box) { box = document.createElement('input'); Object.assign(box, { type: 'text', autocomplete: 'off', spellcheck: false, maxLength: rules.longest, className: 'mi-typed', enterKeyHint: 'done' }); box.setAttribute('aria-label', 'Name'); box.setAttribute('autocapitalize', 'words'); document.body.append(box);
      box.addEventListener('input', () => { typing = box.value; P.version++; }); box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') finish(true); else if (e.key === 'Escape') finish(false); }); box.addEventListener('blur', () => { if (typing != null) finish(typing.trim() !== ''); }); }
    if (typing == null) { typing = first; box.value = first; } P.version++; box.focus({ preventScroll: true });
  }
  function finish(keep) { if (typing == null) return; const s = typing; typing = null; P.version++; box?.blur(); if (keep) P.name(s); }
  // (who looks where: the one gone up to at whoever is looking; the others at the screen, and now and then at each other)
  const others = Object.keys(CAST), P1 = new THREE.Vector3(); function looksAt(id) {
    const i = others.indexOf(id), p = (clock * 0.1 + i * 0.37) % 1; if (deck.slide.picks && (cur.near === id || (cur.key === 'all' && (P.id === id || p < 0.3)))) return eyeW; const mate = others[(i + 1 + Math.floor(clock * 0.1 + i * 0.37) % 5) % others.length];
    if (CAST[id].stand ? p < 0.75 : p > 0.8) { const h = T().head(mate); if (h && mate !== id) return P1.fromArray(h).applyMatrix4(matrix); } return screenAt;
  }
  return G;
}
