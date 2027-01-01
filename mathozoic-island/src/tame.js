// A DINOSAUR OF YOUR OWN: feed a plant eater from your hand till it trusts you. With berries on you the one sign at it says "Offer berries", at its head or at any side of it; you go round
// to its head by yourself (offer.js), a step before its mouth, hold them out, and it turns to you, comes and eats from your hand. If it does not come in a few seconds you go round once more, and then the hand goes back with a word that says why. The question for the handful is on the card while it chews (labs/dino/feedsum.js: its own numbers); with the math off the ring fills first.
// How far it trusts you is seen: it comes sooner, you stand nearer, and the sign says how many more handfuls. Then it is yours: it puts its nose to you, has a name, and goes home to the lab: it lives there, and comes to meet you when you are back. Told Come at its sign, or on its page, it goes with you.
// What the animal does is the island's (isle.tame: labs/dino/taming.js); every number here is rules_tame.js's.
//   the system (systems.js): keys(), step(dt), draw(r), busy, plain()      its page of all of yours: tamepage.js
// THE HAND held out is `arm` below (pi-nebula's setHold, as labs/dino/trytame.js has it); through your own eyes your arms are drawn for it (gather.js: `arms`).
import * as THREE from 'three';
import { count, take as takeOut } from '../../labs/holo-ui/logic.js?v=9';
import { UNIT } from '../../labs/holo-ui/unit.js?v=1';
import { makePrompt } from '../../labs/holo-ui/prompt.js?v=11';
import { makeOver } from '../../labs/holo-ui/over.js?v=11';
import { setHold } from '../../pi-nebula/src/moves.js';
import { MOVE } from '../../pi-nebula/src/player.js';
import { ask as sumOf, factsOf, FITS, LADDER } from '../../labs/dino/feedsum.js?v=4';
import { standAt, wayRound, lengthOf } from './offer.js?v=1';
import { roomFor } from './stops.js?v=15';
import { pockets } from './pens.js?v=2';
import { makeMount } from './mount.js?v=17';
import { makeBeastPack } from './beastpack.js?v=13';
import { makeAnimalsPage } from './tamepage.js?v=18';
import { makeHunter } from './hunter.js?v=12';
import { meatFacts, askMeat } from '../../labs/dino/meatsum.js?v=5';
import { TAME, HUNTER, moreMeals, handfulsLeft, runsOf } from './rules_tame.js?v=10';
export { handfulsLeft };

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t) => t * t * (3 - 2 * t), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), mix = (a, b, k) => a + (b - a) * k, NONE = { x: 0, y: 0, mag: 0 };
// where the palm is held: metres to your right of the middle of you, the least and the most height it goes to for a low or a high mouth, your arm (wrist from shoulder, never quite straight), wrist
// to palm, how high your shoulder is, how you lean, seconds till it is out
export const ARM = { side: 0.35, high: [0.98, 1.2], arm: 0.53, palm: 0.085, shoulder: 1.4, lean: 0.17, out: 0.8 };
// (afraid: and what helps. Whoever ran up to a small one five minutes long was only ever told that it was afraid)
const WHY = { full: 'It is full', afraid: 'It is afraid. Walk slowly', asleep: 'It is asleep', thirsty: 'It is thirsty', water: 'It is in the water', busy: 'It is busy' };
// (why it has not come though nothing of that is so)
export const notNow = (doing = '') => (/graz|eat|leaves/.test(doing) ? 'It is busy eating' : /drink/.test(doing) ? 'It is drinking' : 'It does not want any just now');

// WHICH QUESTION for this handful: one of the three hardest kinds no harder than the child's step that the animal has numbers for, never the kind asked last
// of a herd only the nearest says why it will not eat, and none does while another of them would: "asleep" over one and "afraid" over the next read as one animal that was both. list: [[metres off, its sign], ...]
export function oneWhy(list, another = false) { return another || !list.length ? null : list.reduce((a, b) => (b[0] < a[0] ? b : a))[1]; }
export function pickKind(F, grade, last = null, rand = Math.random) { let L = LADDER.filter(([at, k]) => at <= grade && FITS[k](F)).map((q) => q[1]); if (L.length > 1) L = L.filter((k) => k !== last); L = L.slice(-3); return L[Math.floor(rand() * L.length)] || 'ate'; }
// how many more handfuls till it trusts you
export const moreWord = (n) => (n === 1 ? '1 more handful' : n + ' more handfuls');
// how far someone is from its side, tail and neck too (metres; a: as isle.near has it)
export const besideOf = (a, p) => { const dx = p.x - a.x, dz = p.z - a.z, s = Math.sin(a.heading), c = Math.cos(a.heading), l = a.long * 0.45, u = Math.max(-l, Math.min(l, dx * s + dz * c)); return Math.hypot(dx - s * u, dz - c * u) - a.wide / 2; };
// the first name nobody of yours has
export const freeName = (used, k = 0, L = TAME.names) => { const free = L.filter((n) => !used.includes(n)); return free.length ? free[k % free.length] : L[k % L.length] + ' ' + (used.length + 1); };

export async function make(G) {
  const { isle, me, partner, view, carry, gather, sounds, input, camera, scene, ways, floor } = G, T = isle.tame, had = G.had || {}, ask = gather.ask, V = new THREE.Vector3(), W = new THREE.Vector3(), aim = new THREE.Vector3(), H = () => (G.canvas.clientHeight || innerHeight) / UNIT.k;
  let J = null, last = had.last || null, near = null, woken = false; const have = (good = 'berries') => count(carry.inv, good), play = (n, at) => sounds.play(n, { at }), key = () => (input.touch ? 'Tap' : 'E');
  const bodyOf = (id) => isle.bodies.get(id)?.body || null, mouthOf = (id) => { const B = bodyOf(id); return B && B.o.visible ? isle.taming.mouth.at(B) : null; }, nameOf = (id) => T.of(id)?.called || '';
  const wake = () => { if (!woken) { woken = true; if (T.way() !== TAME.way) T.way(TAME.way); } };
  const mine = () => T.list().filter((m) => m.tame), used = () => mine().map((m) => m.called).filter(Boolean);

  // ---- what is here (gather.js asks, ten times a second) ----
  function here(p, out) {
    if (J || S.hunter?.busy || S.mount?.on || S.pack?.open) return; const berries = have(), raw = S.hunter?.food() || null, tame = mine(); if (!berries && !raw && !tame.length) return; wake(); const N = isle.near(p.x, p.z, HUNTER.near + 6).animals;
    const no = [];
    for (const o of T.offers(p.x, p.z, HUNTER.near + 3)) {
      // (a hunter takes meat or fish, a small one from your hand; a big one, and one asleep: hunter.js)
      const eats = o.eats === 'meat', n = eats ? raw && !S.hunter.big(o) : berries, far = eats ? HUNTER.near : TAME.near.feed; if (!eats && !o.tame && o.off > TAME.near.feed + 3 + 6) continue;
      const a = N.find((q) => q.id === o.id), m = a && mouthOf(o.id); if (!a || !m) continue; if (T.led?.(o.id) || (o.tame && T.under?.(o.id))) continue; /* (first the net comes off it: net.js) */ /* (a baby at your heels has signs of its own: eggs.js) */ const off = Math.hypot(m[0] - p.x, m[2] - p.z), beside = !eats && besideOf(a, p) < TAME.near.beside /* (a long-neck's side is farther from its mouth than you hold a hand out) */, t = { id: 'beast' + o.id, beast: o.id, o, x: a.x, z: a.z, r: Math.max(0.3, a.wide / 2) + 0.4 /* (a little round it: it has moved since the ways' own shape of it was taken, and would stand in its own way) */, heading: a.heading, half: Math.max(0, a.half * 0.9), use: true, by: S };
      if (o.tame) { if (Math.min(off, Math.hypot(a.x - p.x, a.z - p.z) - a.long / 2) < TAME.near.yours) out.push({ ...t, kind: 'yours', reach: TAME.near.yours, last: 0.3, heels: TAME.near.heels }); }
      else if (n && o.may) { if (off < far || beside) out.push({ ...t, kind: 'feed', reach: far + 2, last: 1.6, hold: !gather.math }); }
      else if (n && WHY[o.why] && (off < TAME.near.why || beside)) no.push([off, { ...t, kind: 'why', reach: TAME.near.why, last: 2.2 }]);
    }
    const w = oneWhy(no, out.some((t) => t.kind === 'feed')); if (w) out.push(w);
  }
  const over = (id, up = 0.2) => { const m = mouthOf(id); return m ? new THREE.Vector3(m[0], m[1] + up, m[2]) : null; };
  // (where the sign hangs: at its mouth; and with that out of the picture, for you stand at its side, as far along it as you do see)
  const seen = (id, t) => { const m = over(id); if (!m) return null; const B = new THREE.Vector3(t.x, floor(t.x, t.z) + 1.3, t.z); for (const k of [0, 0.25, 0.5, 0.75, 1, 1.25]) { const p = m.clone().lerp(B, k); V.copy(p).project(camera); if (V.z < 1 && Math.abs(V.x) < 0.72 && Math.abs(V.y) < 0.85) return p; } return m; };
  function sign(t, Q) {
    Q.at = seen(t.beast, t) || V.set(t.x, floor(t.x, t.z) + 1.4, t.z).clone(); Q.aside = 30;
    if (t.kind === 'why') { Q.text = WHY[t.o.why].replace('. ', '\n'); Q.dull = true; return Q; }
    if (t.kind === 'yours') { Q.text = T.of(t.beast)?.order === 'follow' ? 'Stay' : 'Come'; return Q; }
    // (once it has eaten from you, how many more handfuls it wants before it trusts you)
    const meat = t.o.eats === 'meat', what = meat ? S.hunter.name(S.hunter.food(t.o.meal)?.id) : 'berries', left = handfulsLeft(t.o.trust, t.o.needs), more = t.o.trust > 0 ? '\n' + (meat ? moreMeals(left) : moreWord(left)) : ''; if (gather.math) Q.text = 'Offer ' + what + more; else if (input.touch) { Q.key = 'Hold'; Q.text = 'Offer ' + what + more; } else Q.text = 'Hold to offer ' + what + more; return Q;
  }
  function use(t) { if (t.kind === 'why' || J) return; if (t.kind === 'yours') { const m = T.of(t.beast); if (m) order(t.beast, m.order === 'follow' ? 'stay' : 'follow'); return; } start(t.beast); }
  // COME AND STAY: from its sign, or from its page wherever it is
  function order(id, what) { if (!T.order(id, what, what === 'follow' ? { who: 0 } : what === 'home' ? { x: G.lab.x, z: G.lab.z } : {})) return false; const n = nameOf(id) || 'It'; carry.word(what === 'follow' ? n + ' comes with you' : what === 'home' ? n + ' keeps to the lab' : n + ' stays'); G.saved(); return true; }

  // ---- feeding ----
  // (hold: the ring first, with the math off. One of yours is fed from the second sign, F or a tap, which nobody holds: at once)
  function start(id, hold = !gather.math) { const o = T.offers(me.pos.x, me.pos.z, 30).find((q) => q.id === id), meat = o?.eats === 'meat'; if (meat && S.hunter.big(o)) { S.hunter.start(id); return; } J = { id, meat, good: meat ? S.hunter.food(o.meal)?.id || 'meat' : 'berries', most: meat ? o.meal : T.rules.mouthful, state: hold ? 'ring' : 'come', t: 0, k: 0, ring: 0, fed: 0, asked: false, tool: carry.hand, high: 1.1, still: 0, stuck: 0, tries: 0, idle: 0 }; if (J.state === 'come') offer(); else { ask.count({ at: footOf(id), wide: 0, ringUp: () => (view.own ? 1.3 : 1.9) }); ask.fill(0, { ticks: 12, number: null, word: '' }); hum = sounds.play('ring fills'); } }
  let hum = null; const hush = () => { hum?.h?.stop?.(0.05); hum = null; };
  const footOf = (id) => { const m = mouthOf(id), x = m ? m[0] : me.pos.x, z = m ? m[2] : me.pos.z; return new THREE.Vector3(x, floor(x, z), z); };
  // (berries in the hand from now on: it takes notice of them as you walk up)
  function offer() { const n = Math.min(J.most, have(J.good)), B = bodyOf(J.id); if (n < 1 || !B) { letGo(); return; } if (carry.hand) carry.hold(null); J.high = clamp(isle.taming.mouth.high(B) * 0.92, ...ARM.high); if (!seek()) { letGo(NO_WAY); return; } hold(n); J.held = true; }
  const NO_WAY = 'You cannot get to its head', hold = (n) => T.hold({ id: J.id, berries: n, good: J.good, at: palm, soon: () => (J && J.state === 'come' && J.place ? J.place.palm : null) });
  // WHERE YOU GO WITH THEM: before its mouth, round its body (offer.js); asked again when it has moved on, and when you are held up
  const beastOf = (id) => isle.near(me.pos.x, me.pos.z, Math.max(TAME.near.feed, HUNTER.near) + 6).animals.find((q) => q.id === id) || null, room = roomFor(ways, isle);
  function seek() {
    const b = beastOf(J.id), a = T.of(J.id), s = me.c.size || 1; if (!b) return false; const reach = plan(J.high).far, was = [me.pos.x, me.pos.z]; J.from = { x: b.x, z: b.z }; J.seen = J.t;
    const tried = [], ok = (x, z) => room(x, z) && Math.abs(isle.heightAt(x, z) - isle.heightAt(b.x, b.z)) < Math.max(1.6, b.long * 0.12) && !tried.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.05);
    const at = (out) => standAt(b, { out, gap: T.under?.(J.id) ? 0.1 /* (under a net it cannot come to you) */ : mix(...TAME.gap, a ? a.trust : 0), reach, side: ARM.side * s, me: me.pos, ok });
    // (first as on level ground, then for the ground there: from above, a long neck comes down to a hand nearer by)
    for (let k = 0; k < 4; k++) { let P = at(T.reach(J.id, J.high)); if (P) P = at(T.reach(J.id, J.high, P.palm)) || P; if (!P) break; const way = wayRound(b, was, [P.x, P.z], (ax, az, bx, bz) => ways.clear(ax, az, bx, bz)); if (way) { J.place = P; J.way = way; J.last = 4 + J.t + lengthOf(was, way) / 1.1; J.on = null; J.stuck = 0; return true; } tried.push([P.x, P.z]); }
    return false;
  }
  function letGo(word = '') { if (!J) return; const j = J; J = null; if (ask.isOpen) ask.shut(); ask.ringOff(); hush(); T.letGo(); if (word) carry.word(word); if (j.tool && !carry.hand && count(carry.inv, j.tool)) carry.hold(j.tool); }
  function spend(n, good = 'berries') { let left = n; carry.inv.slots.forEach((q, i) => { if (left > 0 && q && q.id === good) left -= takeOut(carry.inv, i, left)?.n || 0; }); carry.A.changed(); }
  T.on((e) => {
    if (e.what === 'goes home') { carry.word((nameOf(e.id) || 'It') + ' has gone home to the lab'); G.saved(); }          // (told to stay somewhere, and forgotten there)
    if (e.what === 'ate' && e.food !== 'hand' && (T.of(e.id)?.tame || S.hunter?.job?.id === e.id)) play('chews', over(e.id));
    if (e.what === 'ate' && e.food === 'hand') { spend(e.berries, e.good); play('berries taken', over(e.id)); }          // (what it ate is gone, also when you have just let go)
    if (!J || e.id !== J.id) return;
    if (e.what === 'ate' && e.food === 'hand') { J.fed++; J.again = false; J.ate = e.berries; J.soon = gather.math && !J.asked ? ['ask', TAME.ask] : ['next', TAME.next]; T.wait(true); }
    else if (e.what === 'tame') moment();
    else if (e.what === 'full' && J.state !== 'moment') { if (J.state === 'ask' || J.soon?.[0] === 'ask') J.full = true; /* (the question stays till it is answered or put away) */ else letGo('It is full'); }
    else if (e.what === 'startled') letGo('You startled it');
    else if (e.what === 'no way') letGo('It cannot get to you there');
  });
  function next() { if (!J) return; if (J.meat && have(J.good) < J.most) { const f = S.hunter.food(J.most); if (f) J.good = f.id; } if (have(J.good) < 1) { letGo(J.meat ? 'No meat left' : 'No berries left'); return; } const o = T.offers(me.pos.x, me.pos.z, 20).find((q) => q.id === J.id); if (o && o.wants < 1) { letGo('It is full'); return; } hold(Math.min(J.most, have(J.good))); T.wait(false); }
  // THE QUESTION, while it chews: about this very animal, and what it has just had
  function question() {
    const o = T.offers(me.pos.x, me.pos.z, 30).find((q) => q.id === J.id); if (!o) { next(); return; } const grade = G.grade(), F = J.meat ? meatFacts(o, T.of(J.id), { ate: J.ate, have: have(J.good), good: J.good }) : factsOf(o, T.of(J.id), { ate: J.ate, have: have() }), kind = J.meat ? null : pickKind(F, grade, last), q = J.meat ? askMeat(F, { grade, last }) : sumOf(F, { grade, kind }), j = J; j.asked = true; if (!q) { j.soon = ['next', TAME.next]; return; } j.state = 'ask'; last = q.id; play('card opens');
    ask.open({ at: footOf(j.id), up: 1.35, wide: 0.8, who: () => (view.own ? null : me.pos), to: { x: me.pos.x, z: me.pos.z }, q, pick: (i, how) => play(how.right ? 'right' : 'wrong'), left: () => { play('card shuts'); if (J === j && j.state === 'ask') letGo(); }, done: () => { play('card shuts'); if (J !== j) return; if (j.full) { letGo('It is full'); G.saved(); return; } j.state = 'hold'; j.soon = ['next', 0.3]; G.saved(); } });
  }
  // IT TRUSTS YOU: its nose comes to you, your hand to its nose, and it has a name
  // (DECIDED 2026-12-28, what it does first: "B: it lives by the lab, and comes to meet you when you are there". The rest of it is the simulation's: labs/ecosystem-rt/tamerules.js `home`)
  function joins(id) { if (!T.note(id).name) T.note(id, { name: freeName(used(), id) }); T.order(id, 'home', { x: G.lab.x, z: G.lab.z }); G.saved(); }
  const goesHome = (id) => { const m = T.of(id); if (m && m.order === 'home') carry.word((nameOf(id) || 'It') + (m.x != null && Math.hypot(m.x - G.lab.x, m.z - G.lab.z) < T.rules.home.r ? ' lives at the lab now' : ' goes home to the lab')); };
  // (a big hunter has had its last meal, and you put the card away, or had gone off before it ate: told from where you are)
  function alone(id) { joins(id); owed = id; carry.word(nameOf(id) + ' trusts you'); play('right'); }
  function moment() { const id = J.id; J.state = 'moment'; J.t = 0; J.soon = null; T.wait(true); T.nudge(id, () => { const [fx, fz] = fwd(), [f, r, y] = TAME.pat.nose; return { x: me.pos.x + (fx * f - fz * r) * size, y: me.drawnY + y * size, z: me.pos.z + (fz * f + fx * r) * size }; }, TAME.nose[1]); joins(id); play('right'); }

  // (a big hunter has just eaten the last of its meals from the ground, and you have walked up to its head: hunter.js)
  function trusts(id, tool) { J = { id, state: 'moment', t: 0, k: 0, ring: 0, fed: 1, asked: true, tool, high: ARM.high[1], still: 0, stuck: 0 }; moment(); }

  // ---- your arm ----
  const fwd = () => [Math.sin(me.heading), Math.cos(me.heading)], size = me.c.size || 1, wrist = me.c.bones.WristR; let armK = 0, looks = false;
  const plan = (high) => { const [fx, fz] = fwd(), n = 0.09 + Math.sqrt(Math.max(0.03, ARM.arm ** 2 - (ARM.shoulder - high / size) ** 2)) * size + ARM.palm; return { far: n, x: me.pos.x + fx * n - fz * ARM.side * size, y: me.drawnY + high, z: me.pos.z + fz * n + fx * ARM.side * size, wx: fx, wz: fz }; };
  // (what lies in the hand lies in the hand as it is drawn, not where it was meant to be)
  function palm() { const p = plan(J ? J.high : 1.1); p.bare = armK < 0.3; if (armK > 0.05 && wrist) { wrist.getWorldPosition(W); p.x = W.x + p.wx * ARM.palm; p.y = W.y + 0.02; p.z = W.z + p.wz * ARM.palm; } return p; }
  const HOLDS = { hands: [null, null], palms: [null, [0, 1, 0]], fingers: [null, [0, 0, 1]], share: [0, 0] };
  function arm(dt) {
    const out = !!J && (J.state === 'hold' || J.state === 'ask' || J.state === 'moment' || (J.state === 'come' && (J.there || J.gap < 0.4)) /* (not held out to nobody while you are still going round it) */), M = me.moves; armK = clamp(armK + (out ? dt : -dt) / ARM.out); const k = smooth(armK), m = J ? mouthOf(J.id) : null;
    if (k > 0.001) {
      const p = plan(J ? J.high : 1.1), [fx, fz] = fwd(); let hx = p.x - p.wx * ARM.palm, hy = p.y - 0.02, hz = p.z - p.wz * ARM.palm, up = [0, 1, 0], fin = [fx, 0.08, fz];
      // THE PAT: the hand comes back to you, its elbow bent, while its nose comes to meet it; then it lies on the skin where the two meet, and strokes it, slowly
      let elbows = null; if (J && J.state === 'moment') {
        const b = bodyOf(J.id), mouth = isle.taming.mouth, near = (f, r, y) => [me.pos.x + (fx * f - fz * r) * size, me.drawnY + y * size, me.pos.z + (fz * f + fx * r) * size], r = smooth(clamp(J.t / 0.8)), rest = near(0.33, 0.27, 1.14); hx = mix(hx, rest[0], r); hy = mix(hy, rest[1], r); hz = mix(hz, rest[2], r); const way = (f, s, y) => [fx * f - fz * s, y, fz * f + fx * s], to = (a, c, q) => a.map((v, n) => mix(v, c[n], q)); up = to(up, way(0.8, 0, -0.45), r); fin = to(fin, way(0.45, 0, 0.85), r); elbows = way(-0.35, 0.55, -0.8);
        if (b && !J.skin && J.t > TAME.pat.from) { const o = near(0.3, 0.2, 1.42), u = near(0.34, 0.2, 1.1); J.skin = [mouth.skin(b, o), mouth.skin(b, u)]; }
        J.pat = clamp((J.pat || 0) + dt * (J.skin && J.t < TAME.nose[1] - 0.5 ? 1.7 : -1.7)); if (J.skin && J.pat > 0) {
          const s = smooth(J.pat), A = mouth.spot(b, J.skin[0]), C = mouth.spot(b, J.skin[1]); if (A && C) { const w = 0.5 - 0.5 * Math.cos((J.t - TAME.pat.from) / TAME.pat.secs * 2 * Math.PI), P = to(A, C, w), S0 = near(0.02, 0.2, 1.3), out = [S0[0] - P[0], S0[1] - P[1], S0[2] - P[2]], l = Math.hypot(...out) || 1, n = out.map((v) => v / l), f = way(0.35, 0, 0.94), dot = f[0] * n[0] + f[1] * n[1] + f[2] * n[2], g = f.map((v, k) => v - n[k] * dot), gl = Math.hypot(...g) || 1; const lift = 0.028 + 0.03 * w * (1 - w) * 4 * 0.5; hx = mix(hx, P[0] + n[0] * lift - g[0] / gl * ARM.palm, s); hy = mix(hy, P[1] + n[1] * lift - g[1] / gl * ARM.palm, s); hz = mix(hz, P[2] + n[2] * lift - g[2] / gl * ARM.palm, s); up = to(up, n.map((v) => -v), s); fin = to(fin, g.map((v) => v / gl), s);
            // (each stroke is heard, down and up, that the hand lies on its skin the whole of)
            const half = TAME.pat.secs / 2, nth = Math.floor((J.t - TAME.pat.from) / half); if (nth !== (J.stroke || 0) && s > 0.7 && J.t + half < TAME.nose[1] - 0.15) { J.stroke = nth; play('nose stroked', new THREE.Vector3(hx, hy, hz)); } }
        }
      }
      HOLDS.hands[1] = [hx, hy - 0.3 * (1 - k), hz]; HOLDS.palms[1] = up; HOLDS.fingers[1] = fin; HOLDS.elbows = elbows ? [null, elbows] : null; HOLDS.share[1] = k; setHold(M, HOLDS); M.bow = ARM.lean * k;
    } else if (looks) { M.hold = null; M.bow = 0; }
    if (J && m) { aim.set(...m); M.look = aim; looks = true; } else if (looks && k <= 0.001) { M.look = null; looks = false; }
  }

  // ---- before you are walked (gather.js) ----
  function before(dt, o, push) {
    const r = S.mount.before(dt, o, push); if (r) return r; arm(dt); if (!J) return null; if (carry.open || (push && J.state !== 'come') || (push && J.t > 0.25) || !bodyOf(J.id)) { letGo(); return null; } J.t += dt; const m = mouthOf(J.id), dx = m ? m[0] - me.pos.x : 0, dz = m ? m[2] - me.pos.z : 0, d = Math.hypot(dx, dz), a = T.of(J.id), O = bodyOf(J.id).o.position, yaw = Math.atan2(O.x - me.pos.x, O.z - me.pos.z) /* (by the middle of it: turned by its mouth, so near and to the side, the two of you would go round and round) */, still = { ...o, move: NONE, run: false, yaw };
    if (J.state === 'ring') { const h = gather.held; if (!h && J.ring <= 0 && J.t > 0.3) { letGo(); return null; } if (h) hum ||= sounds.play('ring fills') || { h: null }; else hush(); J.ring = clamp(J.ring + (h ? dt / TAME.ring : -dt * 1.6)); ask.fill(J.ring, { ticks: 12, number: null, word: '' }); if (J.ring >= 1) { hush(); play('ring full'); ask.ringOff(); J.state = 'come'; J.t = 0; offer(); } return { ...still, face: turned(yaw) }; }
    const o1 = T.offers(me.pos.x, me.pos.z, 30).find((q) => q.id === J.id), why = o1 ? o1.why : 'far';
    if (J.state === 'come') {
      // (what presses it now: a hunter, its own thirst. Told once it has had a moment to take notice of you)
      if (J.t > 1.2 && why && !(a && a.ph)) { letGo(WHY[why] || 'It has gone'); return null; }
      const b = beastOf(J.id), on = J.on ||= { x: me.pos.x, z: me.pos.z }; J.stuck = Math.hypot(me.pos.x - on.x, me.pos.z - on.z) > 0.08 ? (J.on = null, 0) : J.stuck + dt; const held = J.stuck > 0.7;
      if (b && ((held && J.tries++ < 3) || (J.t - J.seen > 0.25 && Math.hypot(b.x - J.from.x, b.z - J.from.z) > 0.4)) && !seek()) { letGo(NO_WAY); return null; }
      while (J.way.length > 1 && Math.hypot(J.way[0][0] - me.pos.x, J.way[0][1] - me.pos.z) < 0.3) J.way.shift(); const [x, z] = J.way[0]; J.gap = Math.hypot(J.place.x - me.pos.x, J.place.z - me.pos.z);
      // (there: you turn to it, and then it may come)
      if (J.there || J.gap < 0.12 || ((held || J.t > J.last) && J.gap < 0.6)) { J.there = (J.there || 0) + dt; if ((J.there > 0.2 && !me.turning?.on && Math.abs(wrap(J.place.yaw - me.heading)) < 0.3) || J.there > 1.5) { J.state = 'hold'; J.t = J.there = 0; J.idle = 0; J.low = null; } look(dt, m); return { ...still, yaw: J.place.yaw, face: turned(J.place.yaw, 0.15) }; }
      if (J.t > J.last || (held && J.tries > 3)) { letGo(NO_WAY); return null; }
      look(dt, m); return { ...o, move: { x: 0, y: 1, mag: clamp((0.4 + J.gap * 1.2) / 2, 0.15, 1) }, run: false, yaw: Math.atan2(x - me.pos.x, z - me.pos.z) };
    }
    if (J.state === 'moment' && J.t > TAME.moment) { const id = J.id; letGo(); goesHome(id); hello(id); return null; }
    if (J.soon && (J.soon[1] -= dt) <= 0) { const w = J.soon[0]; J.soon = null; if (w === 'ask') question(); else next(); if (!J) return null; }
    // IT COMES IN A FEW SECONDS, or you are told why it does not: eating it comes on, and as long as its head comes nearer; looking at you it is given twice as long. Before that you go round to its head
    // once more, for it may have turned away, or stand too near you
    if (J.state === 'hold' && !J.soon) {
      if (a && (a.ph === 'eat' || a.ph === 'chew')) { J.idle = 0; J.low = null; } else { if (J.low == null || d < J.low - 0.15) { J.low = d; J.idle = 0; } J.idle += dt * (a && ['look', 'come', 'stop'].includes(a.ph) ? 0.5 : 1); }
      if (J.idle > (a && a.ph ? TAME.comes : why ? 1 : TAME.comes * (J.again ? 0.5 : 1))) {          // (one that has taken no notice of you twice: sooner)
        if (why || d > 12 || J.again) { letGo(d > 14 ? 'It has gone' : WHY[why] || notNow(beastOf(J.id)?.doing)); return null; }
        J.again = true; J.state = 'come'; J.t = J.tries = 0; if (!seek()) { letGo(NO_WAY); return null; }
      }
    }
    look(dt, m); return { ...still, face: turned(yaw, a && ['eat', 'chew', 'ask'].includes(a.ph) ? 0.5 : 0.25) };
  }
  // (you turn with it, but not at every step it takes: what is in your hand would swing about before its mouth)
  const turned = (yaw, idle = 0.25) => (me.turning?.on || Math.abs(wrap(yaw - me.heading)) > idle ? yaw : null);
  // (through your own eyes the view goes to its head and your hand; from behind it comes round only as far as to see both)
  function look(dt, m) { if (!m || performance.now() - input.lookedAt < 900) return; const k = 1 - Math.exp(-dt * 2.2), O = bodyOf(J.id).o.position, yaw = Math.atan2((m[0] + O.x) / 2 - me.pos.x, (m[2] + O.z) / 2 - me.pos.z), d = wrap(yaw - view.yaw), keep = 0.45; if (view.own) { view.yaw += (d + 0.06) * k; const far = Math.max(0.5, Math.hypot(m[0] - me.pos.x, m[2] - me.pos.z)), to = J.state === 'ask' ? -0.05 : clamp(Math.atan2(m[1] - 0.15 - me.pos.y - 1.62, far), -0.75, 0.35); view.pitch += (to - view.pitch) * k; } else if (Math.abs(d) > keep) view.yaw += (d - Math.sign(d) * keep) * k; }

  // ---- your partner ---- beside and behind you, out of its way and out of your view of it
  let spot = null, spotFor = 0;
  function mate() {
    if (!J || J.state === 'ring') { spot = null; spotFor = 0; return null; } const m = mouthOf(J.id); if (!m) return null; const face = Math.atan2(m[0] - partner.pos.x, m[2] - partner.pos.z), at = V.set(...m), P = J.place || me.pos;          // (by where you will stand)
    if (spotFor !== J.place) { spotFor = J.place; spot = null; const dir = Math.atan2(m[0] - P.x, m[2] - P.z); let best = 1e9; for (const a of [2.0, -2.0, 1.6, -1.6, 2.5, -2.5]) for (const r of [1.5, 2.2]) { const x = P.x + Math.sin(dir + a) * r, z = P.z + Math.cos(dir + a) * r; if (ways.near(x, z).some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 0.5) || isle.waterDepthAt(x, z) > 0.5 || (!view.own && Math.hypot(x - camera.position.x, z - camera.position.z) < 1.6)) continue; const d = Math.hypot(x - partner.pos.x, z - partner.pos.z) + (view.own ? 0 : a > 0 ? 0 : 0.8); if (d < best) { best = d; spot = [x, z]; } } }
    if (spot && J.state !== 'moment') { const d = Math.hypot(spot[0] - partner.pos.x, spot[1] - partner.pos.z); if (d > 0.3) return { to: spot, v: Math.min(1.8, 0.4 + d), face, look: d > 1 ? null : at }; } return { to: null, v: 0, face, look: at };
  }

  // ---- a second thing to do at one of yours: a small sign under the first, F or a tap ----
  const seconds = [], more = [makePrompt(scene), makePrompt(scene), makePrompt(scene)]; let second = [];
  // (what there is to do, by who does it: fed again when it is hungry or hurt; ridden, its pack: mount.js, pack.js push theirs)
  seconds.push((id) => { if (T.led?.(id)) return null; const m = T.of(id), o = T.offers(me.pos.x, me.pos.z, 12).find((q) => q.id === id); const f = o?.eats === 'meat' ? S.hunter.food(o.meal) : null; return m && o && o.may && (o.eats === 'meat' ? f : have()) && (m.food < TAME.hungry.food || m.health < TAME.hungry.health) ? { text: f ? 'Put down ' + S.hunter.name(f.id) /* (EGGS: a hunter eats from the ground, hunter.js) */ : 'Offer berries', act: () => start(id, false) } : null; });
  // (one that brings a key of its own, `code` and `letter`, may be a third: lead.js)
  const CODES = ['KeyF', 'KeyG'], LETTERS = ['F', 'G'];

  // (how fast each of yours runs, by its kind, told to the island: it goes with you as fast as its page says. One hurt goes as it can)
  // (and one that stays behind at a river, or finds a way round by a ford, says so, once each time)
  let toldAt = 0; const river = new Map(), speeds = (dt) => { if ((toldAt -= dt) > 0) return; toldAt = 1; for (const m of mine()) { T.runs?.(m.id, Math.round(runsOf(m, MOVE) * 10) / 10); const r = river.get(m.id) || { said: '', n: 0 }, is = m.bank ? 'bank' : m.fords ? 'fords' : ''; r.n = is && is === r.is ? r.n + 1 : 0; r.is = is; if (!is) { r.dry = (r.dry || 0) + 1; if (r.dry > 8) r.said = ''; } else { r.dry = 0; if (r.n >= 2 && r.said !== is) { r.said = is; carry.word((nameOf(m.id) || 'It') + (is === 'bank' ? ' waits on the bank: the water is too deep' : ' goes round by shallow water')); } } river.set(m.id, r); } };

  // ---- the markers over yours ----
  const marks = new Map(), at3 = new THREE.Vector3(), says = () => G.address?.get('hungry') || TAME.hungry.says;
  function markers(dt) {
    const list = mine().filter((m) => m.x != null && !S.unsigned?.(m.id)).slice(0, TAME.marker.most), seen = new Set(), way = new Map();
    // (those that stand together, far off, have one between them: the nearest one's)
    for (const m of list) { const dx = m.x - me.pos.x, dz = m.z - me.pos.z; way.set(m.id, [Math.hypot(dx, dz), Math.atan2(dx, dz)]); } const kept = []; for (const m of [...list].sort((p, q) => way.get(p.id)[0] - way.get(q.id)[0])) { const [d, b] = way.get(m.id), k = marks.get(m.id), with1 = d > TAME.marker.together[0] && kept.some(([e, c]) => e > TAME.marker.dim && Math.abs(Math.atan2(Math.sin(b - c), Math.cos(b - c))) < TAME.marker.together[1] * (k?.with ? 1.4 : 1)); if (k) k.with = with1; if (!with1) kept.push([d, b]); }
    for (const m of list) {
      const name = m.called || m.name; let k = marks.get(m.id); if (k && k.name !== name) { for (const o of [k.M.label.group, k.M.away.group, k.M.tick]) o.removeFromParent(); k = null; } if (!k) marks.set(m.id, k = { name, M: makeOver(G.signs.group, name, { whole: true }), k: 0 }); seen.add(m.id);
      const B = bodyOf(m.id), d = Math.hypot(m.x - me.pos.x, m.z - me.pos.z), top = B && B.o.visible ? B.o.position.y : floor(m.x, m.z), a = isle.near(m.x, m.z, 1).animals.find((q) => q.id === m.id), long = a ? a.long : 4; at3.set(m.x, top + long * 0.42 + 0.35, m.z);
      const on = !k.with && !carry.open && !G.base?.up && S.mount?.on !== m.id && !(J && J.id === m.id && J.state !== 'moment') && !(near && near.beast === m.id && !(J && J.state === 'moment')); k.M.update(dt, camera, H(), { at: at3, close: says() === 'word' && m.food < TAME.hungry.low, /* (its word is read from far off too) */ doing: m.bank ? 'waits on the bank' : d < TAME.marker.dim && says() !== 'word' ? '' : m.hurt ? 'hurt' : m.food < TAME.hungry.low && says() === 'word' ? 'hungry' : m.order === 'stay' ? 'staying' : '', on, words: d > 4 || !!J });
      // (dim when it is near you: it is there to find it by)
      const dim = d < TAME.marker.dim ? 0.4 : 1; k.k += (dim - k.k) * (1 - Math.exp(-dt * 4)); k.M.tick.children.forEach((q, i) => { q.material.uniforms.uK.value = (i ? 0.9 : 0.32) * k.k; });
    }
    for (const [id, k] of marks) if (!seen.has(id)) k.M.update(dt, camera, H(), { at: at3.set(0, -50, 0), on: false });
  }

  // ---- going with you, and left far behind in thick jungle ---- as your partner does: out of your sight for a while, it has caught up when you look again. Not one that is shut in somewhere, or has
  // no way to you: that one is where it is, and its page says so
  const behind = new Map(); let looked = 0; const sees = (x, y, z) => { V.set(x, y, z).project(camera); return V.z < 1 && Math.abs(V.x) < 1.1 && Math.abs(V.y) < 1.2; };
  function catchUp(dt) {
    if ((looked -= dt) > 0) return; looked = 0.5; for (const m of mine()) { const d = m.x == null ? 0 : Math.hypot(m.x - me.pos.x, m.z - me.pos.z), off = m.order === 'follow' && !m.bank && !m.fords && !T.led?.(m.id) && !m.stuck && !m.hurt && d > TAME.behind.far && !(d < 90 && sees(m.x, floor(m.x, m.z) + 1.5, m.z)) && S.mount.on !== m.id; const t = off ? (behind.get(m.id) || 0) + 0.5 : 0; behind.set(m.id, t); if (t < TAME.behind.secs) continue; behind.set(m.id, TAME.behind.secs - 1.5);
      // (a different place behind you each try, till there is room for it there)
      const w = view.yaw + Math.PI + (Math.random() - 0.5) * 1.4, r = mix(...TAME.behind.at, Math.random()) + (S.mount.on ? 6 : 0), x = me.pos.x + Math.sin(w) * r, z = me.pos.z + Math.cos(w) * r; if (!sees(x, floor(x, z) + 1.5, z) && shutIn(m) === shutIn({ x, z })) T.bring(m.id, x, z); }
  }
  // (which side of the fences a place is on: the pen it is in, or 0 for the open. A gate that stands open is no wall)
  let pens = [], pensAt = -1e9; const wallsOf = () => (isle.fence ? isle.fence.runs().flatMap((id) => isle.fence.run(id).pieces.filter((p) => p.built && !(p.gate && p.open)).map((p) => [[p.a[0], p.a[2]], [p.b[0], p.b[2]]])) : []), shutIn = (q) => { const now = performance.now(); if (now - pensAt > 3000) { pensAt = now; const W = wallsOf(); pens = W.length ? pockets({ walls: W, lab: G.lab }) : []; } return pens.findIndex((p) => p.has(q.x, q.z)) + 1; };

  // ---- ?tame=horned,runner ---- for trying things out: the nearest of each kind is yours from the start, beside you
  const asked = (G.address?.get('tame') || '').split(',').filter(Boolean).map((kind) => ({ kind, id: 0, t: 0 }));
  function given(dt) {
    for (const q of asked) { if ((q.t -= dt) > 0) continue; q.t = 0.5; if (!q.id) { wake(); const L = isle.near(me.pos.x, me.pos.z, 900).animals.filter((a) => a.kind === q.kind && !a.young && !T.of(a.id)?.tame).sort((a, b) => Math.hypot(a.x - me.pos.x, a.z - me.pos.z) - Math.hypot(b.x - me.pos.x, b.z - me.pos.z)); if (!L.length) continue; q.id = L[0].id; T.own(q.id); continue; }
      const m = T.of(q.id); if (!m || !m.tame) continue; if (!T.note(q.id).name) T.note(q.id, { name: freeName(used(), q.id) }); T.order(q.id, 'stay'); const w = view.yaw + (asked.indexOf(q) - (asked.length - 1) / 2) * 0.9 + 0.35, r = 9 + (q.tries || 0) * 1.5; if (Math.hypot(m.x - me.pos.x, m.z - me.pos.z) < 14 + (q.tries || 0) * 1.5) { asked.splice(asked.indexOf(q), 1); break; } q.tries = (q.tries || 0) + 1; T.bring(q.id, me.pos.x + Math.sin(w) * r, me.pos.z + Math.cos(w) * r); }
  }

  // ---- once it is yours ---- its page says the rest; the first time, which key opens it
  let owed = 0; function hello(id) { if (!had.told) { had.told = true; carry.tell(input.touch ? 'Tap the bag to see your animals' : 'Press I to see your animals'); } }

  const S = {
    here, sign, use, before, mate, moment, order, seconds, wake, mouthOf, bodyOf, mine, nameOf, mount: null, get job() { return J; }, get busy() { return !!J || !!S.mount?.on || !!S.hunter?.busy; }, get arms() { return armK > 0.02 || !!S.mount?.hands || !!S.hunter?.arms; }, trusts, alone, trustOf: (id) => T.of(id)?.trust || 0, get lifted() { return !!S.mount?.on; }, over, start, letGo, /* (the second sign that this key presses, for whoever taps it) */ panelOf: (code) => more[second.findIndex((q, i) => (q.code || CODES[i]) === code)]?.panel || null,
    // the names there are to tap for one of yours, and one of them (or typed) given it
    names: (id, n = 6) => { const no = used(); return TAME.names.filter((q) => !no.includes(q)).slice(0, n); }, name(id, text) { const t = String(text || '').replace(/[^\p{L}\p{M} '.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, TAME.longest); if (!t) return false; T.note(id, { name: t }); G.saved(); return true; },
  };
  gather.more.push(S);
  // (a second sign tapped)
  const pressed0 = carry.pressed, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); carry.pressed = (x, y, touch) => { if (!carry.open && second.length) { ndc.set(x / carry.A.W * 2 - 1, 1 - y / carry.A.H * 2); ray.setFromCamera(ndc, camera); for (const [i, Q] of more.entries()) { const m = second[i] && Q.panel.meet(ray); if (m && m.x > -6 && m.y > -8 && m.x < Q.panel.w + 6 && m.y < Q.panel.h + 8) { second[i].act(); return true; } } } return pressed0.call(carry, x, y, touch); };

  const acts = [], page = makeAnimalsPage(G, { S, order, acts }), parts = [page]; S.herd = page; /* (not `page`: this is one of gather.more, where that says a page is up just now) */ S.acts = acts; const mount = S.mount = makeMount(G, S); parts.push(mount); const pack = S.pack = makeBeastPack(G, S); parts.push(pack); const hunter = S.hunter = makeHunter(G, S); hunter.had(had.hunter); parts.push(hunter);
  return {
    S, page, mount, pack, get job() { return J; }, get busy() { return parts.some((p) => p.busy); }, order, name: S.name, start, letGo, marks,
    keys() { for (const p of parts) p.keys?.(); second.forEach((q, i) => { if (!carry.open && input.tap(q.code || CODES[i])) q.act(); }); },
    step(dt) {
      if (owed && !J) { hello(owed); owed = 0; } if (asked.length) given(dt); speeds(dt); catchUp(dt); near = null; for (const p of parts) p.step?.(dt); const g = gather.sign, id = g && g.beast; second = [];
      if (J && !ask.isOpen && J.state !== 'ring' && J.soon?.[0] !== 'ask' /* (the question that comes may be this very number) */) { const a = T.of(J.id), o = J.state === 'moment' ? null : T.offers(me.pos.x, me.pos.z, 30).find((q) => q.id === J.id), at = over(J.id, 0.34); if (at) gather.sign = J.state === 'moment' ? (J.t > 1.2 ? { key: '', text: (nameOf(J.id) || 'It') + ' trusts you', dull: false, up: 0, aside: 34, at } : null) : o && !o.tame && o.trust > 0 ? { key: '', text: (o.eats === 'meat' ? moreMeals : moreWord)(handfulsLeft(o.trust, o.needs)), dull: false, up: 0, aside: 34, at } : null; }
      if (id && T.of(id)?.tame) { near = { beast: id }; for (const f of seconds) { const q = f(id); if (q && second.length < (q.code ? 3 : 2)) second.push(q); } }
      if (g) g.below = second.length * 50;
      more.forEach((P, i) => { const q = second[i]; if (q) { P.set(input.touch ? 'Tap' : q.letter || LETTERS[i], q.text, !!q.dull); P.hang(camera, g.at, g.up || 0, H(), g.aside || 0, g.below); V.set(0, -1, 0).applyQuaternion(camera.quaternion); P.panel.group.position.addScaledVector(V, P.panel.group.scale.x * 50 * (i + 1)); } P.panel.show(!!q && !carry.open); P.panel.update(dt); });
      markers(dt);
    },
    // (P: the page, its pack and your hands let go at once; what it has in its mouth it eats, and pays for. The word about its page is said when you are back)
    aside() { const some = !!J || page.open || pack.open; if (J) { if (J.state === 'moment') owed = J.id; letGo(); } pack.shut(); if (page.open) page.show(false); return hunter.aside() || some; },
    draw(r) { for (const p of parts) p.draw?.(r); }, above(dt) { for (const p of parts) p.above?.(dt); },
    plain() { return { v: 1, last, told: !!had.told, rode: mount.told, hunter: hunter.plain() }; },
  };
}
