// MAKING A THING YOURSELF, the lab's choices tried for real: what lies on the ground and how it is taken (ground.js, spots.js), what the first axe
// is made of (recipes.js), and three whole ways of making it. Switched off (as the lab opens) nothing of it is there.
//   'A'  on the screen    a page beside what you carry: each thing as a wire with its parts under its name (makescreen.js)
//   'B'  with your hands  down on one knee, the parts laid before you, the wire of the thing over them, the hands joining them (makeground.js, makehands.js)
//   'C'  out of the air   where it is wanted (a tree, without an axe): its wire before you, the beam run backwards into it (makeair.js)
// THE SAME IN ALL THREE. A thing is a wire of itself, part by part; a part that is to hand is bright, one that is missing faint, and the sign names it
// ("1 more vine"). E starts it. Math on: a question on the trees' card, then it makes itself. Math off: E is held, and it stops where it is while the key is
// up. A part leaves the pack at the moment it goes in, so nothing is ever lost: put away half made, every part is back. The answer changes nothing of what you get.
//   const K = makeMaking(A, page)       A: the page's own store, camera, people, card and beam (main.js here; mathozoic-island/src/craft.js in the game)
//   page: { heightAt(x, z), mode(), first(), walks() (someone is pushing to walk), mapOpen(), bare, loose (ground.js makeLoose, or left out: the page has its own things on the ground) }
//     and, where the page wants it its own way:  sign(S | null) the page's one sign says it: { at, up, aside, ok, id, lack } (else a sign of this file's own);  button: false, no button for a thumb
//     asks: { q(set, id) the question, paid(id) it is answered already, on: { who, to, pick }, left(), done(id) } (else the ladder at K.step);  room(id, recipe) will the made thing fit;
//     stand(side) where there is room to kneel: { x, z, yaw } or null;  eyes(own) out of your own eyes and back;  heard(what, at) 'part laid' | 'stone set' | 'vine wound' | 'made'
//     many(id): several of it may be made at once (the game's maker, 2027-01-01: "there should be a way to create multiple ropes at once"): under the row of things stands how many, and one question is asked for them all: asks.q, paid, done are told how many
//   K.on, K.way, K.set, K.step (the draft ladder's), K.loose (.show, .take)       K.switch(on)   K.begin(id) as if E had been pressed
//   a way: { open(id), shut(), up, ready, secs, run(t, dt) -> [parts just in], finish(), spot (what the card hangs at), asking(on), panels, press, click, update }
import * as THREE from 'three';
import { SETS, MANY, lack, canMake, units, counted, takeOut, giveBack, some, ONE } from './recipes.js?v=7';
import { add, count, bestTool, store } from './logic.js?v=9';
import { matched } from './things.js?v=15';
import './makepics.js?v=11';
import { make, recipe as pair, STEPS, LADDER } from './making.js?v=10';
import { makeHands } from './makehands.js?v=16';
import { makePrompt } from './prompt.js?v=11';
import { makeScreen } from './makescreen.js?v=15';
import { makeGround } from './makeground.js?v=2';
import { makeAir } from './makeair.js?v=15';
import { Panel, keepIn } from './holo.js?v=10';
import { drawFrame, drawSlot, drawButton, glow, INK } from './frame.js?v=1';
import { write, widthOf } from './type.js?v=4';
import { pxAt } from './prompt.js?v=11';

export const nameOf = (id) => ONE[id] || id, AN = (w) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
export const WAYS = { A: 'On the screen', B: 'With your hands', C: 'Out of the air' };
// what is missing, in the fewest words: "1 more vine", "1 more stick, 2 more vines"
export const lackWords = (s, R) => lack(s, R).filter((q) => q.more).map((q) => `${q.more} more ${some(q.more, q.id).replace(/^\d+ /, '')}`).join(', ');

// how high over a thing at your feet its sign hangs, so that it is whole on the screen however near you stand: metres
const LW = new THREE.Vector3(), LQ = new THREE.Quaternion();
// (corner: what stands in the lower left corner of the screen, the small map: [how far it reaches in, how far up], pixels; null: nothing there)
function lowest(camera, x, y, z, up, H, corner = null) {
  LQ.copy(camera.quaternion).invert(); const t = Math.tan(camera.fov * Math.PI / 360);
  for (let i = 0; i < 3; i++) { LW.set(x, y + up, z).sub(camera.position).applyQuaternion(LQ); if (LW.z > -0.3) return up; const most = -LW.z * t, px = 2 * most / H, off = corner ? Math.max(0, Math.min(1, (corner[0] + 60 - (LW.x / px + corner[2] / 2)) / 60)) : 0, under = -most + (36 + (corner ? corner[1] : 0) * off) * px - LW.y; if (under <= 0) return up; LW.set(0, 1, 0).applyQuaternion(LQ); up += under / Math.max(0.3, LW.y); }
  return up;
}
export function makeMaking(A, page) {
  matched(); const { heightAt } = page, NONE = { list: [], show: '', take: 'light', on() {}, update() {}, near: () => null, lift() {} }, heard = page.heard || (() => {});
  const hands = makeHands(A, page), loose = page.loose || NONE, sign = page.sign ? null : makePrompt(A.front); const lean = new THREE.Vector3(), fwd = new THREE.Vector3(), rt = new THREE.Vector3(); let leanK = 0, at4 = [0, 0.72, -0.08, -0.33], on = false, way = 'A', set = 'C', step = 1, chosen = null, job = null, asking = false, last = null, near = null, held = false, direct = false, eyes = null;
  const MOST = 20, counts = new Map(), most = (id = chosen) => (id && page.many?.(id) ? Math.min(MOST, ...recipe(id).of.map(([k, m]) => Math.floor(counted(A.inv, k) / m))) : 1), num = (id = chosen) => Math.max(1, Math.min(most(id), counts.get(id) || 4));
  const list = () => Object.keys(SETS[set].of), recipe = (id = chosen) => ({ id, of: SETS[set].of[id] });
  const X = { A, page, hands, loose, get list() { return list(); }, get chosen() { return chosen; }, get job() { return job; }, get asking() { return asking; }, recipe, get set() { return set; }, get way() { return way; }, get busy() { return !!job || asking; },
    can: (id = chosen) => !!id && canMake(A.inv, recipe(id).of) && (!page.room || page.room(id, recipe(id).of)), heard, lack: (id = chosen) => lackWords(A.inv, recipe(id).of), start, cancel, close,
    get n() { return num(); }, turn(d) { if (job || asking || most() < 2) return false; counts.set(chosen, Math.max(1, Math.min(most(), num() + d))); choices.panel.dirty = true; heard('part laid', ways[way].spot); return true; },
    verb: () => (A.math || way !== 'A' ? 'Make ' : 'Hold to make ') + (num() > 1 ? `${num()} ${MANY[chosen] || nameOf(chosen)}` : AN(nameOf(chosen))),
    choose(id) { if (chosen === id || job || asking) return; chosen = id; ways[way].chose?.(); choices.size(); }, get choices() { return choices; } };
  // (the first thing that can be made; else the first that is not made yet)
  const first = () => list().find((id) => X.can(id) && !count(A.inv, id)) || list().find((id) => !count(A.inv, id)) || list()[0];

  // THE FEW THINGS THAT CAN BE MADE, over the work (ways B and C): a wire of each, its number beside it (1, 2, 3)
  const choices = (() => {
    const S = 62, G = 30, cols = () => { const n = list().length; return A.tall && n > 4 ? Math.ceil(n / 2) : n; } /* (an upright phone is too narrow for more than four side by side: two rows) */, V = new THREE.Vector3(), R = new THREE.Vector3(), panel = new Panel({ w: 200, h: 104, depth: false, order: 48, draw(g, P) {
      const L = list(), out = []; drawFrame(g, 0, 0, P.w, P.h, { cut: [12, 6, 12, 6], steps: { top: [[14, 70, 5]] }, lit: ['top0'], inner: 0, grid: 0, film: 0.62, line: 1.1 }); const N = cols(); L.forEach((id, i) => { const x = 28 + i % N * (S + G), y = Math.floor(i / N) * 92, hot = P.hit('choose:' + id, x - 16, y, S + 22, N < L.length ? 96 : P.h, { choose: id }), onIt = id === chosen; if (!A.touch) write(g, String(i + 1), x - 7, y + 46, 12, { align: 'right', colour: onIt ? INK.hot : INK.soft }); drawSlot(g, x, y + 12, S, hot ? 'hot' : onIt ? 'on' : 'full'); out.push({ key: id, id, x: x + S / 2, y: y + 12 + S * 0.48, size: S * 0.86, hot: hot, dim: !X.can(id) }); write(g, nameOf(id)[0].toUpperCase() + nameOf(id).slice(1), x + S / 2, y + 93, 10, { align: 'center', colour: onIt ? INK.hot : INK.soft }); }); P.items(out);
      // (how many of it: less, the number, more)
      if (most() > 1) { const y = P.h - 42, m = P.w / 2, k = num(); for (const d of [-1, 1]) { const x = m + d * 74 - 22, off = d < 0 ? k < 2 : k >= most(), hot = !off && P.hit('more:' + d, x, y, 44, 32, { more: d }); drawButton(g, x, y, 44, 32, off ? 'off' : hot ? 'hot' : ''); g.beginPath(); g.moveTo(x + 15, y + 16); g.lineTo(x + 29, y + 16); if (d > 0) { g.moveTo(x + 22, y + 9); g.lineTo(x + 22, y + 23); } glow(g, 1.6, off ? INK.dim : INK.hot, 0.5); } write(g, `${k} ${k > 1 ? MANY[chosen] || nameOf(chosen) : nameOf(chosen)}`, m, y + 21, 13, { align: 'center', colour: '#ffffff' }); }
    } }); panel.speed = 6; A.front.add(panel.group);
    return { panel, size() { const n = cols(), w = 28 + n * (S + G) - G + (n < list().length ? 24 : 14), h = 104 + 92 * (Math.ceil(list().length / n) - 1) + (most() > 1 ? 46 : 0); if (Math.abs(w - panel.w) > 0.5 || h !== panel.h) panel.size(w, h); panel.dirty = true; },
      hang(camera, at, up, aside = 0) { V.set(at.x, at.y + up, at.z); const s = pxAt(camera, V, A.H) * (A.tall ? 0.95 : 1.05); panel.group.position.copy(V).addScaledVector(R.set(0, 1, 0).applyQuaternion(camera.quaternion), (panel.h / 2 + (A.tall ? 52 : 8)) * s).addScaledVector(R.set(1, 0, 0).applyQuaternion(camera.quaternion), (aside + panel.w / 2) * s); const k = keepIn(panel, camera, s); panel.group.quaternion.copy(camera.quaternion); panel.group.scale.setScalar(s * k); } };
  })();
  // (for a thumb: what C does, over "Carrying"; way A has its page beside what is carried)
  const button = new Panel({ s: 1, w: 104, h: 40, depth: false, order: 57, items: false, draw: (g, P) => { const hot = P.hit('make', 0, 0, P.w, P.h, { make: true }); drawFrame(g, 0, 0, P.w, P.h, { cut: [12, 0, 12, 0], inner: 0, grid: 0, film: hot ? 0.8 : 0.5, line: 1.2 }); write(g, ways[way].up ? 'Put away' : 'Make', P.w / 2, 26, 13, { align: 'center', colour: INK.hot }); } }); A.hud.add(button.group);
  const ways = { A: makeScreen(X), B: makeGround(X), C: makeAir(X) };

  // ── from the parts to the thing ──
  function start() {
    const W = ways[way]; if (!on || job || asking || !W.up || !W.ready || !chosen) return false; if (!X.can()) { W.nudge?.(); return false; }
    if (A.math && page.asks?.paid(chosen, num())) go(true);
    else if (A.math) { const [R, S] = pair(set, chosen), q = page.asks ? page.asks.q(set, chosen, num()) : make(step, R, S, { last, first: !last || !last.startsWith(`make:${chosen}:`) }); last = q.key; asking = true; W.asking?.(true); A.ask.open({ ...(page.asks?.on || {}), at: W.spot, up: W.card.up, wide: W.card.wide, side: 1 /* (always to the right of the work: on the screen its left is the wire itself) */, q, done: () => { asking = false; page.asks?.done(chosen, num()); go(true); }, left: () => { page.asks?.left(); if (!asking) return; asking = false; W.asking?.(false); } }); }
    else go(false); return true;
  }
  function go(auto) { const W = ways[way]; job = { id: chosen, units: units(recipe().of), auto, many: num(), t: 0, idle: 0, took: [], from: [], n: 0 }; W.begin?.(); if (!auto) { A.ask.count({ at: W.spot, wide: W.ring.wide, ringUp: W.ring.up }); ring(); } }
  const ring = () => { if (job && !job.auto) A.ask.fill(Math.min(1, job.t / ways[way].secs), { ticks: Math.max(6, job.units.length * 3), number: null, word: '', key: 'E' }); };
  function cancel() { if (asking) A.ask.shut(); if (!job) return; const j = job; job = null; A.ask.ringOff(); giveBack(A.inv, j.took, j.from); A.changed(); ways[way].undo?.(); }
  function finish() { const id = job.id, own = job; job = null; if (!own.auto) A.ask.ringOff(); add(A.inv, id, 1);
    // (the others of the batch: each out of its own parts, as long as they are there and there is room for it)
    for (let i = 1; i < own.many; i++) { const took = [], from = []; for (const u of own.units) { const q = takeOut(A.inv, u); if (!q) break; took.push(u); from.push(q); } if (took.length < own.units.length || !add(A.inv, id, 1)) { giveBack(A.inv, took, from); break; } }
    page.asks?.made(id); ways[way].finish(id); if (way !== 'B') heard('made', ways[way].spot); A.changed(); }
  function close() { cancel(); ways[way].shut(); }
  function openIt(id = null) { if (!on || job || asking) return; const W = ways[way]; direct = false; if (W.up) { close(); return; } chosen = id || first(); choices.size(); W.open(); }

  const low = (p, up) => (eyes ? lowest(eyes, p.x, heightAt(p.x, p.z), p.z, up, A.H, A.on.mini && !A.tall ? [190, 130, A.W] : null) : up);
  const K = {
    loose, hands, ways, X, get on() { return on; }, get way() { return way; }, set way(v) { if (v === way) return; close(); way = v; ways.A.redo(); }, get set() { return set; }, set set(v) { if (v === set) return; close(); set = v; chosen = null; last = null; ways.A.redo(); }, get step() { return step; }, set step(v) { step = v; last = null; }, get chosen() { return chosen; }, get job() { return job; }, get asking() { return asking; }, sign, choices,
    // (at(id): opened where it is wanted, all of it there: begun as soon as they are ready, and not asked for twice)
    get busy() { return on && (hands.busy || !!ways[way].still); }, get up() { return ways[way].up; }, get spot() { return ways[way].spot; }, at(id = null) { openIt(id); direct = !!ways[way].up && most() < 2 /* (how many is said first) */; }, open: openIt, close, start, begin(id) { if (!ways[way].up) openIt(id); else X.choose(id); return start(); },
    switch(v) { if (v === on) return; if (!v) close(); on = v; loose.on(v); ways.A.redo(); },
    // (nothing in the pack, the things on the ground again)
    empty() { close(); for (const p of loose.list) if (p.state !== 'going') { p.state = 'lying'; } }, give(id = null, less = null) { const R = SETS[set].of[id || SETS[set].first]; for (const [k, n] of R) for (let i = count(A.inv, k); i < n - (k === less ? 1 : 0); i++) add(A.inv, k, 1); A.changed(); },
    // ── what the page asks ── the thing before you: a loose one; a tree there is no axe for (way C)
    aim(best) {
      near = null; if (!on) return best; if (hands.busy || ways[way].up) return null; const y = A.people.you, p = loose.near(y.x, y.z, y.yaw); if (p && (!best || best.kind === 'pile' || Math.hypot(p.x - y.x, p.z - y.z) < Math.hypot(best.t.x - y.x, best.t.z - y.z))) return { kind: 'pile', loose: true, word: 'Take the ' + p.id, t: p, at: { x: p.x, y: heightAt(p.x, p.z), z: p.z }, up: low(p, loose.show === 'wire' ? 0.62 : 0.3) };
      if (way === 'C' && best && best.kind === 'tree' && !bestTool(A.inv, 'axe')) { near = best; return null; } return best;
    },
    use(target) { if (!on || (A.own.open && way !== 'A') || (A.chop.cardOpen && !asking) || A.chop.busy) return false; if (target && target.loose) { K.pick(target.t); return true; } if (ways[way].up) { if (A.math) start(); return true; } if (near) { openIt(list().find((id) => /axe$/.test(id) && id !== 'handaxe')); direct = true; return true; } return false; },
    // a loose thing taken: straight up the beam, or gone to and picked up with the left hand
    pick(p) {
      if (p.state !== 'lying' || hands.busy) return; if (loose.take === 'light' || page.first()) { loose.lift(p); return; } const y = A.people.you, d = Math.hypot(p.x - y.x, p.z - y.z) || 1, [a, b] = [(p.x - y.x) / d, (p.z - y.z) / d], S = y.grip.size;
      // (so that it lies ahead and a little to the left: 14 cm left, 42 ahead)
      const L = 0.14 * S, F = 0.44 * S, yaw = Math.atan2(a, b) - Math.atan2(L, F), x = p.x - Math.cos(yaw) * L - Math.sin(yaw) * F, z = p.z + Math.sin(yaw) * L - Math.cos(yaw) * F; A.walk.goTo(x, z, [x + Math.sin(yaw), z + Math.cos(yaw)], () => { if (p.state !== 'lying' || hands.busy) return; A.walk.stop(); hands.stoop({ x: p.x, y: heightAt(p.x, p.z) + (p.id === 'stick' ? 0.02 : 0.05), z: p.z }, () => loose.lift(p)); });
    },
    press(code) { if (!on) return false; const W = ways[way]; if (code === 'KeyC') { if (page.mode() !== 'plan' && !A.chop.busy && !(A.chop.cardOpen && !asking) && !page.mapOpen()) { if (W.up) close(); else openIt(); } return true; } if (!W.up) return false; if (asking) { return A.ask.press(code); } if (W.press?.(code)) return true; if (code === 'Escape') { close(); return true; } const n = /^(?:Digit|Numpad)([1-5])$/.exec(code); if (n) { const id = list()[+n[1] - 1]; if (id) X.choose(id); return true; } if (code === 'KeyE') { if (A.math) start(); return true; } return false; },
    get panels() { return on ? [[choices.panel, 'camera', 'making'], ...(sign ? [[sign.panel, 'camera', 'making']] : []), [button, 'hud', 'making']] : []; },
    // (a pointer put down on what a held key would do, with math off: the thing pressed is the one that is made)
    grab(r) { if (!on || A.math || !r || !(r.go || typeof r.make === 'string')) return false; if (typeof r.make === 'string') X.choose(r.make); return true; },
    turn: X.turn, get many() { return on && ways[way].up && most() > 1; }, get n() { return num(); },
    click(r) { if (r.more) X.turn(r.more); else if (r.choose) X.choose(r.choose); else if (r.go) { if (ways[way].up) { if (A.math) start(); } else K.use(null); } else if (r.make) openIt(); },
    things: () => (on ? loose.list.filter((p) => p.state === 'lying') : []),
    // ── each frame ──
    before(dt) { A.camera.position.sub(lean); lean.set(0, 0, 0); if (!on && !hands.busy) return; hands.before(dt); }, after(dt) { if (!on && !hands.busy && !hands.group.children.length) return; hands.after(dt); },
    // (after walk.js has put the camera where it goes, before anything is hung before it)
    look(dt, camera) {
      eyes = camera;
      // (kneeling, the eyes behind them come down and nearer with them: walk.js's own camera, moved a little after it has gone where it goes)
      const L = on && ways[way].lean, to = L && ways[way].up && page.mode() === 'walk' && !page.first() && hands.kind === 'kneel' ? 1 : 0; leanK += (to - leanK) * (1 - Math.exp(-dt * 3.6)); if (leanK < 0.002 && !to) leanK = 0; if (leanK && page.mode() === 'walk') { for (let i = 0; i < 4; i++) at4[i] += ((asking ? (A.tall ? ways.B.leanTall : ways.B.leanAsk) : ways.B.lean)[i] - at4[i]) * (1 - Math.exp(-dt * 4)); const l = at4; fwd.set(0, 0, -1).applyQuaternion(camera.quaternion); fwd.y = 0; fwd.normalize(); rt.set(1, 0, 0).applyQuaternion(camera.quaternion); lean.copy(fwd).multiplyScalar(l[1] * leanK).addScaledVector(rt, l[0] * leanK); lean.y = l[2] * leanK; camera.position.add(lean); camera.rotation.x += l[3] * leanK; }
    },
    update(dt, camera, press) {
      { const show = on && page.button !== false && way !== 'A' && A.touch && page.mode() === 'walk' && !A.own.open && !page.mapOpen() && !A.ask.isOpen && !job, s = ways[way].up; if (s !== button.was) { button.was = s; button.dirty = true; } button.show(show); button.group.position.set(A.W / 2 - (A.tall ? 174 : 66), -A.H / 2 + (A.tall ? 30 : 78) + (page.bare ? 0 : 26), 0); button.update(dt); }
      loose.update(dt, camera); if (!on) { if (sign?.panel.group.visible) { sign.panel.show(false); sign.panel.update(dt); } return; } held = press; const W = ways[way];
      // (walking off puts it away)
      if (W.up && W.walksOff !== false && page.mode() === 'walk' && page.walks() && !(job && job.auto)) close();
      // (asked for at the tree: what is to be made is said already, and it is not asked twice)
      if (direct && W.up && W.ready) { direct = false; if (A.math) start(); }
      if (!A.math && held && !job && !asking && W.up && W.ready && X.can() && !K.spent) start(); if (!held) K.spent = false;
      if (job) { const g = job.auto || held; if (g) { job.t += dt; job.idle = 0; } else job.idle += dt; const now = W.run(Math.min(job.t, W.secs), g ? dt : 0); for (const i of now) { const id = job.units[i]; const got = takeOut(A.inv, id); if (got) { job.took.push(id); job.from.push(got); } } if (now.length) { A.changed(); if (way !== 'B') heard('part laid', W.spot); } ring(); if (job.t >= W.secs) { K.spent = true; finish(); } else if (!job.auto && job.idle > 0.9 && job.t < 0.5) cancel(); }
      for (const k in ways) ways[k].update(dt, camera); const over = A.tall ? 0.45 : 0;      // (a tall screen has no room beside the wire: over it)
      // the sign: at the work, or at a tree there is no axe for
      const show = W.sign && W.up && W.ready && !job && !asking; if (page.sign) page.sign(show ? { at: W.spot, up: W.sign.up + over * 0.5 /* (under the row of things) */, aside: A.tall ? 0 : W.sign.aside, ok: X.can(), id: chosen, n: num(), lack: X.lack() } : null); else { if (show) { const ok = X.can(); sign.set(A.touch ? 'Tap' : 'E', ok ? X.verb() : X.lack(), !ok); sign.hang(camera, W.spot, W.sign.up + over, A.H, A.tall ? 0 : W.sign.aside); } else if (near && !W.up && !job) { sign.set(A.touch ? 'Tap' : 'E', 'Make an axe', false); sign.hang(camera, near.at, near.up, A.H, 16); } sign.panel.show(show || (!!near && !W.up && !job)); sign.panel.update(dt); }
      choices.panel.show(!!W.choices && W.up && W.ready && !job && !asking && list().length > 1); if (choices.panel.group.visible && choices.at !== most() + chosen) { choices.at = most() + chosen; choices.size(); } if (choices.panel.group.visible && W.choices) choices.hang(camera, W.spot, W.choices.up + over, A.tall ? 0 : W.choices.aside); choices.panel.update(dt);
    },
    // ── the lab's window ──
    window({ el, chips, slider, buttons, note, add }) {
      add(chips('Making', 'On: you start with nothing, stones, sticks and vines lie on the ground, and C makes things. Off: the lab as it was.', [[true, 'On'], [false, 'Off']], () => on, (v) => { K.switch(v); page.reset(); }));
      add(el('div', 'cw-h', 'On the ground'), chips('How it shows', 'How a loose thing says that it can be taken.', [['sign', 'A sign only', 'The small sign once you stand by it, as at a tree.'], ['glint', 'A glint', 'A band of light runs over it now and then.'], ['wire', 'Its wire', 'Its wireframe rises off it as you come near.']], () => loose.show, (v) => { loose.show = v; }), chips('Taken', 'With E, or a click on it.', [['hand', 'You bend down', 'You bend down and touch it, and it goes up the beam.'], ['light', 'As you walk', 'It goes up the beam from where it lies.']], () => loose.take, (v) => { loose.take = v; }));
      add(el('div', 'cw-h', 'The first axe'), chips('Made of', 'What you must find first.', Object.entries(SETS).map(([k, S]) => [k, S.name, S.line]), () => set, (v) => { K.set = v; }), buttons(['Give me the parts', 'The parts of the first tool, put into what you carry.', () => K.give()], ['All but one', 'The same with one part missing.', () => { A.inv = store(100, 12, []); const R = SETS[set].of[SETS[set].first], id = R[R.length - 1][0]; K.give(null, id); A.changed(); }]));
      add(el('div', 'cw-h', 'Making it'), chips('Where', 'C opens it.', Object.entries(WAYS), () => way, (v) => { K.way = v; }), buttons(['Open it', 'The same as C.', () => openIt()]), slider('Question', 'The draft questions, step 1 (counting the parts) to ' + STEPS + '. Asked with math on.', 1, STEPS, () => step, (v) => { K.step = v; words.textContent = `${LADDER[v - 1].title}, about grade ${Math.floor(LADDER[v - 1].grade / 10) || 'K'}.`; })); const words = note(`${LADDER[step - 1].title}.`); add(words);
    },
  };
  A.making = K; return K;
}
