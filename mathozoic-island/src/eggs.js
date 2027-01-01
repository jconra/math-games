// NESTS, EGGS AND BABIES: one of systems.js's. From the second day the island keeps a nest of each kind (labs/dino/nests.js); one you come near is on your map. "Take an egg": you bend and lift it out in both arms, and carry it, slowly,
// for it wants to be kept warm; "Put the egg in" at an incubator (incubator.js), warmer or cooler, a girl or a boy; it is turned once a day; and one day it hatches (hatch.js), looks at you, and is yours: you name it, and it is at your
// heels (babies.js) till it has grown. The hatchery log is "Eggs" on what you carry (logpage.js). Every number is rules_eggs.js's; the sums are eggsum.js's, at most one an act, and never one that changes how much there is.
//   the system: keys(), step(dt), draw(r), busy, plain()        ?egg=horned:0.9  an egg so far on in the first incubator (none stands: in your arms)       ?baby=horned:0.2  one so far grown, at your heels      ?nests=1  the nests from the first day
//   FOR OTHERS: E.arms: the egg you carry, { kind, form, t } or null      E.give(kind, form)  one into your arms      E.log      E.babies.list
import * as THREE from 'three';
import { EGGS, KINDS } from '../../labs/dino/eggkinds.js?v=2';
import { makeLift } from './lift.js?v=2';
import { makeIncubator } from './incubator.js?v=14';
import { left, likes, warmNow, warmth, degrees, dampOf, dampOff, pressed } from './eggtime.js?v=5';
import { makeHatch } from './hatch.js?v=11';
import { CUE } from './rules_hatch.js?v=1';
import { atLab, doorSpot } from './heel.js?v=4';
import { inside } from '../../labs/dino/walk.js?v=6';
import { makeBabies } from './babies.js?v=11';
import { makeLogPage } from './logpage.js?v=17';
import { makeRecord } from './hatchery.js?v=2';
import { askEgg } from './eggsum.js?v=4';
import { leads, watched, begins, takes, tells, roundIt, behindYou, carriedOff } from './eggturn.js?v=3';
import './eggpics.js?v=3';
import { makeRaid } from './nestraid.js?v=1';
import { RAID } from './rules_nests.js?v=1';
import { PARENT } from '../../labs/ecosystem-rt/parentrules.js?v=1';
import { EGG, BABY, INCUBATOR, DAMP } from './rules_eggs.js?v=4';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), NONE = { x: 0, y: 0, mag: 0 };

export async function make(G) {
  const { isle, me, partner, view, carry, gather, sounds, input, scene, ways } = G, S = G.of.stations, tame = G.of.tame?.S, had = G.had || {}, ask = gather.ask, V = new THREE.Vector3(), W = new THREE.Vector3(), L = makeLift(me), play = (n, at, o = {}) => sounds.play(n, { at: at?.clone ? at.clone() : at, ...o }); if (!S || !tame || !isle.nests) return {};
  const R = makeRecord(had), { log, kin } = R, seen = new Set(had.seen || []), last = had.last || {}; let arms = had.arms || null, J = null, mesh = null, told = !!had.told, cried = false, looked = 0, warned = 0, given = false, asked = 0, wait = 1.5, tries = 0, since = 0; const day = () => carry.needs?.day ?? 1, saved = () => G.saved();
  const formOf = (k) => (EGGS[k].as ? isle.nests.form(k) : 0), name = (k, f) => isle.nests.name(k, f), egg = (kind) => { const q = isle.nests.egg(kind), m = new THREE.Mesh(q.geometry, q.material); m.castShadow = m.receiveShadow = true; m.name = 'egg'; scene.add(m); return m; }, sizeOf = (kind) => ({ wide: EGGS[kind].long * 0.78 + 0.02, thick: EGGS[kind].wide * 0.36 });
  const free = () => S.all('incubator').some((b) => takes({ egg: b.data.egg, hatching: H.b === b })), standing = () => S.all('incubator').length > 0;

  const E = {
    get arms() { return arms; }, log, seen, get job() { return J; }, get busyHands() { return !!J || at() || !!B.job; }, give(kind, form = 0) { if (arms || !EGGS[kind]) return false; arms = { kind, form, t: 0 }; if (carry.hand) carry.hold(null); saved(); return true; },
    // the incubator's calls
    put(b) { if (!arms || J || !takes({ egg: b.data.egg, hatching: H.b === b })) return; J = { what: 'put', b, state: 'go', t: 0, spot: I.front(b) }; },
    choose(b, sex) { const e = b.data.egg; if (!e || e.sex !== null) return; e.sex = sex; e.turned = day(); saved(); if (gather.math) { I.page.show(false); question(b, 'warmer'); return; } play('switch', I.bowl(b, V)); if (dampOff(e)) I.page.dirty = true; else I.page.show(false); /* (its dial is still to be set: the page stays) */ },
    damp(b, by) { const e = b.data.egg; if (!e) return; const to = pressed(e, by); if (to === dampOf(e)) return; e.damp = to; I.page.dirty = true; play('switch', I.bowl(b, V)); saved(); },
    due: (b) => { const e = b.data.egg; return !!e && e.sex !== null && e.turned !== day() && left(e) > 0; }, turn(b) { if (!J) J = { what: 'turn', b, state: 'go', t: 0, spot: I.front(b) }; },
    // (its time has come, and you stand behind it or beside it: you walk round to its front, where it hatches before your eyes)
    round(b) { if (!J && !arms) J = { what: 'round', b, state: 'go', t: 0, spot: I.front(b) }; },
  };
  const I = makeIncubator(G, S, { put: E.put, turn: E.turn, round: E.round, choose: E.choose, damp: E.damp, due: E.due, arms: () => arms, busy: () => E.busyHands, at: (b) => H.b === b }), B = makeBabies(G, { S: tame, L, had: had.babies, last }), H = makeHatch(G, { I, L, babies: B, done: hatchedAll });
  const raid = makeRaid(G, { arms: () => arms, had: had.owed, lose() { if (!arms) return null; const q = { kind: arms.kind, mesh: mesh || egg(arms.kind) }; if (!mesh) q.mesh.position.copy(L.chest(W)); q.mesh.visible = true; arms = null; mesh = null; J = null; L.off(0.02); return q; } });          // (a hunter's nest, its parents, and the egg that falls: nestraid.js)
  S.kind('incubator', I.kind); const page = makeLogPage(G, { log });

  // ── the questions ── one as it is laid in warm, and one a day as it is turned; while its dial is not where it likes it, that is what is asked about, and with the answer the dial is set; the ring's way with the math off is that nothing is asked
  function question(b, kind = null) {
    const e = b.data.egg, F = { name: name(e.kind, e.form), likes: likes(e.kind, e.sex), now: Math.min(warmNow(e), likes(e.kind, e.sex) - 1), days: EGGS[e.kind].days, gone: Math.floor(e.gone + 1e-6), eggs: EGGS[e.kind].eggs, turns: 4, damp: dampOf(e), wants: DAMP[e.kind], press: INCUBATOR.damp.press }, grade = G.grade(), off = !!dampOff(e), q = askEgg(F, { grade, last: last.egg, about: off ? 'damp' : null, kind: !off && kind === 'warmer' && (F.likes - F.now <= 10 || grade >= 20) ? kind : null }), j = J = { what: 'ask', b, state: 'ask', t: 0 }; last.egg = q.id; const f = I.front(b); play('card opens');
    ask.open({ at: b.to(-0.04, 0, 0.3, new THREE.Vector3()), up: 1.5, wide: 0.75, who: () => (view.own ? null : me.pos), to: { x: f.x, z: f.z }, q, pick: (i, how) => play(how.right ? 'right' : 'wrong'), left: () => { play('card shuts'); if (J === j) J = null; }, done: () => { play('card shuts'); if (J === j) J = null; play('switch', I.bowl(b, V)); if (off && b.data.egg === e) { e.damp = DAMP[e.kind]; carry.word(`${e.damp} percent damp`); } saved(); } });
  }

  // ── what is here, its sign, the key ──
  const more = {
    get busy() { return !!J || at() || !!B.job; }, get page() { return I.page.open; }, get arms() { return L.k > 0.02 && !H.filmed; }, get lifted() { return L.low; },
    here(p, out) {
      if (J || at() || B.job || tame.mount?.on) return;
      if (!arms) for (const n of isle.nests.near(p.x, p.z, EGG.reach + 1)) { const far = Math.hypot(n.x - p.x, n.z - p.z); if (far < n.r + EGG.reach) out.push({ kind: 'nest', id: 'nest' + n.id, nest: n, x: n.x, z: n.z, r: 0.3, reach: n.r + EGG.reach, last: 0.4, use: true, by: more }); }
      for (const r of B.list.values()) { if (r.held || r.meal || Math.hypot(r.q.x - p.x, r.q.z - p.z) > BABY.reach || arms) continue; out.push({ kind: 'baby', id: 'baby' + r.id, beast: r.id, x: r.q.x, z: r.q.z, r: 0.15, reach: BABY.reach, last: 0.5, use: true, by: more, r2: r }); }
    },
    sign(t, Q) {
      if (t.kind === 'nest') { const n = isle.nests.of(t.nest.id) || t.nest; Q.at = V.set(n.x, n.y + 0.75, n.z).clone(); if (!n.may) { Q.text = n.name + ' nest\nThe last eggs stay'; Q.dull = true; } else if (!free()) { Q.text = n.name + ' nest\n' + (standing() ? 'Your incubator is full' : 'An egg needs an incubator'); Q.dull = true; } else Q.text = 'Take an egg\n' + n.name + ', ' + n.eggs + ' here'; return Q; }
      const m = isle.tame.of(t.beast), q = t.r2.q; if (!m) return null; Q.at = V.set(q.x, (q.y ?? isle.heightAt(q.x, q.z)) + (t.r2.long || 0.5) * 0.6 + 0.28, q.z).clone(); Q.aside = 24; const n = m.called || 'it', food = B.wants(t.r2), has = got(food); Q.text = !has ? 'Stroke ' + n + (food ? '\nIt is hungry for ' + food : '') : food === 'meat' ? 'Toss ' + has + ' to ' + n : 'Feed ' + n; return Q;
    },
    use(t) { if (J || at() || B.job) return; if (t.kind === 'nest') { const n = isle.nests.of(t.nest.id); if (n && n.may && free() && !arms) take(n); return; } const food = B.wants(t.r2); if (!got(food)) B.stroke(t.beast); else if (food === 'meat') B.toss(t.beast); else B.feed(t.beast); },
    before, mate, lies: () => B.shown,
  };
  const at = () => H.on && !H.job.wait;
  // (what of that food is in your pack, by its name: '' none. A hunter eats meat or fish, tossed to it: toss.js)
  const got = (food) => (food === 'berries' ? (carry.inv.slots.some((q) => q && q.id === 'berries') ? food : '') : food === 'meat' ? tame.hunter?.food(1)?.id || '' : '');
  // (one that lies in its shell and looks at you: the key, or a tap at its sign, picks it up)
  const use0 = gather.use; gather.use = () => { if (H.asks && at()) { H.lift(); return true; } return use0.call(gather); };
  gather.more.push(more); tame.unsigned = (id) => !!B.get(id)?.held;          // (no sign over one that is just out of its egg)
  tame.seconds.push((id) => { const m = B.get(id) && !arms ? isle.tame.of(id) : null; return m ? { text: m.order === 'follow' ? 'Stay' : 'Come', act: () => tame.order(id, m.order === 'follow' ? 'stay' : 'follow') } : null; });

  // ── an egg out of its nest ── you step up to the one that is taken next, bend, and lift it to your chest
  function take(n) { const at = isle.nests.next(n.id, me.pos); if (!at) return; const dx = at.x - n.x, dz = at.z - n.z, l = Math.hypot(dx, dz), a = l > 0.05 ? Math.atan2(me.pos.x - at.x, me.pos.z - at.z) : Math.atan2(me.pos.x - n.x, me.pos.z - n.z); J = { what: 'take', n, at, state: 'go', t: 0, spot: { x: at.x + Math.sin(a) * EGG.stand, z: at.z + Math.cos(a) * EGG.stand, heading: wrap(a + Math.PI) }, tool: carry.hand }; if (carry.hand) carry.hold(null); }
  // (walked to a place and turned as you are to stand there: the movement for this frame, or null: you are there)
  // (and round the incubator, where you stand behind it: eggturn.js)
  const roomAt = (x, z) => ways.free(x, isle.heightAt(x, z), z, 0.28) && !ways.near(x, z).some((q) => q.id !== J?.b?.id && inside(q, x, z, 0.28)[0] > 0.02);
  function go(dt, o, s) { const by = J.b && !J.there ? roundIt(J.b, [me.pos.x, me.pos.z], [s.x, s.z], roomAt) : null, dx = (by ? by[0] : s.x) - me.pos.x, dz = (by ? by[1] : s.z) - me.pos.z, d = Math.hypot(dx, dz) + (by ? 0.8 : 0); if (by) J.long = 5; J.stuck = J.on && Math.hypot(me.pos.x - J.on[0], me.pos.z - J.on[1]) < 0.004 ? (J.stuck || 0) + dt : 0; J.on = [me.pos.x, me.pos.z]; if (!J.there && d > 0.05 && J.t < 6 + (J.long || 0) && !(J.stuck > 0.7)) return { ...o, move: { x: 0, y: 1, mag: clamp((0.22 + d * 2.2) / 2, 0.11, 0.7) }, run: false, yaw: Math.atan2(dx, dz) }; J.there = true; const ok = (Math.abs(wrap(s.heading - me.heading)) < 0.08 && !me.turning?.on && me.speed < 0.1) || J.t > 8 + (J.long || 0); if (!view.own && performance.now() - input.lookedAt > 1200) view.yaw += wrap(s.heading - 0.8 - view.yaw) * (1 - Math.exp(-dt * 2)); else if (view.own) { view.yaw += wrap(s.heading - view.yaw) * (1 - Math.exp(-dt * 5)); view.pitch += (-0.75 - view.pitch) * (1 - Math.exp(-dt * 4)); } return ok ? null : { ...o, move: NONE, run: false, yaw: s.heading, face: s.heading }; }
  function before(dt, o, push) {
    if (tame.mount?.on) { if (L.on) L.off(dt); return null; }
    if (B.job) { const r = B.before(dt, o, push); if (!B.hands(dt)) L.off(dt); if (r) return r; }
    // (one that waits for you leaves your hands to whatever else you are at)
    if (leads({ on: H.on, waits: H.on && H.job.wait, job: J, arms })) { const r = hatching(dt, o, push); if (r) { if (!H.hands(dt)) L.off(dt); return r; } }
    if (J) {
      J.t += dt; const still = { ...o, move: NONE, run: false, yaw: me.heading };
      if (J.state === 'ask') { if (push || carry.open) { ask.shut(); J = null; return null; } if (!ask.isOpen) { J = null; return null; } L.off(dt); return still; }
      if (J.state === 'go') { if (push && J.t > 0.25) { leave(); return null; } const r = go(dt, o, J.spot); if (arms) hold(dt); else L.off(dt); if (r) return r; if (J.what === 'round') { J = null; return still; } J.state = 'down'; J.t = 0; return still; }
      const down = J.state === 'down', chest = L.chest(new THREE.Vector3()), k = arms || J.mesh ? sizeOf((arms || J).kind || J.n.kind) : sizeOf(J.n ? J.n.kind : J.b.data.egg.kind);
      if (J.what === 'take') { const u = smooth(down ? J.t / EGG.down : 1 - J.t / EGG.up), a = J.at; L.to(dt, { x: mix(chest.x, a.x, u), y: mix(chest.y, a.y, u), z: mix(chest.z, a.z, u) }, { ...k, look: V.set(a.x, a.y, a.z) }); if (down && J.t > EGG.down + 0.15) lift(); else if (!down && J.t > EGG.up) { J = null; if (!told) { told = true; carry.tell('Keep it warm'); } } return still; }
      if (J.what === 'put') { const a = I.bowl(J.b, W, arms?.kind), u = smooth(down ? J.t / EGG.down : 1 - J.t / 0.7); if (down) L.to(dt, { x: mix(chest.x, a.x, u), y: mix(chest.y, a.y, u) + 0.05 * Math.sin(u * Math.PI), z: mix(chest.z, a.z, u) }, { ...k, look: a }); else L.off(dt); if (down && J.t > EGG.down + 0.1) laid(); else if (!down && J.t > 0.6) { const b = J.b; J = null; I.look(b); } return still; }
      if (J.what === 'turn') { const e = J.b.data.egg, a = I.bowl(J.b, W), u = smooth(down ? J.t / 0.8 : 1); if (!e) { J = null; return null; } if (J.state !== 'up') L.to(dt, { x: mix(chest.x, a.x, u), y: mix(chest.y, a.y, u), z: mix(chest.z, a.z, u) }, { ...sizeOf(e.kind), look: a }); else L.off(dt); if (down && J.t > 0.95) { J.state = 'roll'; J.t = 0; J.r0 = e.roll || 0; } else if (J.state === 'roll') { e.roll = J.r0 + smooth(J.t / 1.1) * Math.PI * 0.8; if (J.t > 1.2) { J.state = 'up'; J.t = 0; e.turned = day(); e.roll = wrap(e.roll); saved(); } } else if (J.state === 'up' && J.t > 0.45) { const b = J.b; J = null; if (gather.math) question(b); else carry.word('Turned'); } return still; }
    }
    if (arms) { hold(dt); if (gather.job) { gather.letGo(); carry.word('Your arms are full'); } if (carry.hand) carry.hold(null); return { ...o, run: false, move: { x: o.move.x * EGG.walk, y: o.move.y * EGG.walk, mag: o.move.mag * EGG.walk } }; }
    if (!B.job && L.on) L.off(dt); return null;
  }
  const hold = (dt) => { const q = sizeOf(arms.kind); L.to(dt, L.chest(W), { ...q, look: false }); };
  // (walked off before the egg was in your hands)
  function leave() { const j = J; J = null; if (j && j.tool && !arms && !carry.hand) carry.hold(j.tool); }
  function lift() { const q = isle.nests.take(J.n.id, J.at.i); if (!q) { leave(); return; } J.kind = q.kind; arms = { kind: q.kind, form: q.form, t: 0 }; mesh = egg(q.kind); mesh.position.set(q.x, q.y, q.z); mesh.rotation.set(0, -q.turn, -(q.lie ?? 1.2)); J.state = 'up'; J.t = 0; J.mesh = true; play('egg taken', mesh.position); raid.took(J.n.id, q.kind); saved(); }
  function laid() { const b = J.b; b.data.egg = { kind: arms.kind, form: arms.form, sex: null, warm: degrees(arms.kind, arms.t), damp: INCUBATOR.damp.start, gone: 0, turned: 0, roll: wrap(me.heading - Math.PI / 2 - b.turn * Math.PI / 2) /* (as it lay across your arms) */, token: `${arms.kind}-${day()}-${Math.floor(Math.random() * 1e6)}` }; arms = null; raid.done(); mesh?.removeFromParent(); mesh = null; J.state = 'up'; J.t = 0; J.kind = b.data.egg.kind; play('part laid', I.bowl(b, V)); saved(); }

  // ── it hatches ── as you come up to it
  function hatching(dt, o, push) {
    const b = H.b, s = I.front(b), d = Math.hypot(s.x - me.pos.x, s.z - me.pos.z); if ((push || carry.open || d > 2.4) && !H.held) { if (!H.job.wait) { H.wait(true); J = null; me.moves.look = null; } return null; } if (push) o = { ...o, move: NONE }; H.wait(false);
    J ||= { what: 'watch', state: 'go', t: 0, b }; J.t += dt; const r = J.there ? null : go(dt, o, s); if (Math.abs(wrap(s.heading - me.heading)) < 0.1 && J.there) J.ok = true; const eyes = H.look(); if (eyes) me.moves.look = eyes; const h = H.heading, off = Math.abs(wrap(h - me.heading)); return r && !J.ok ? r : { ...o, move: NONE, run: false, yaw: h, face: off > 0.05 ? h : null };
  }
  // (what has come of it is written down the moment the island has made it, long before you have seen all of it: the egg gone, the baby yours, in the log, with a name to begin with. A page shut in between finds it so)
  function born(e) {
    const token = String(e.token), b = S.all('incubator').find((q) => q.data.egg?.token === token), was = b ? b.data.egg : kin[token] || {}; if (b) delete b.data.egg;
    const q = R.born({ token, kind: isle.tame.of(e.id)?.kind || was.kind, form: was.form || 0, sex: was.sex ?? 1 }, { name: firstName(), day: day() }); isle.tame.note(e.id, { name: q.name }); isle.tame.order(e.id, 'follow', { who: 0 }); saved();
  }
  const firstName = () => { const used = isle.tame.list().map((q) => q.called).concat(Object.values(kin).map((q) => q.name)); return BABY.names.find((n) => !used.includes(n)) || tame.names(0, 1)[0] || 'Bo'; };
  function hatchedAll(id, far = false) { J = null; me.moves.look = null; saved(); if (far) return; play('right'); setTimeout(() => { if (G.may() && !carry.open) G.of.tame.page.show(true, { id, name: true }); }, 900); }
  isle.tame.on((e) => { if (e.what === 'hatched') { H.hatched(e); born(e); } });
  // NEVER LOST: whoever hatched with you and is not there (the page was shut in the very second it was made, or worse) is there again, as big as it was
  function kept(dt) {
    if (!isle.taming.folk || (since += dt) < 1) return; const L0 = isle.tame.list(); for (const m of R.unheard(L0)) born({ id: m.id, token: m.egg }); R.now(L0);
    for (const q of R.lost(L0, since)) isle.nests.hatch({ token: q.token, kind: q.kind, form: q.form, sex: q.sex, grow: q.grow, x: me.pos.x - Math.sin(view.yaw) * 2, z: me.pos.z - Math.cos(view.yaw) * 2, heading: me.heading, who: 0 }); since = 0;
  }
  B.grown = (m) => { R.grown(m.egg); carry.word((m.called || m.name) + ' has grown up'); saved(); };

  // ── your partner ── beside you, clear of your view, watching too
  let spot = null;
  function mate() {
    if (!J || J.what === 'take') { const g = raid.mate(); if (g) { spot = null; return g; } }          // (at a hunter's nest they wait farther off: nestraid.js)
    const w = watched({ on: H.on, waits: H.on && H.job.wait, job: J }), j = w === 'job' ? J : w ? { b: H.b } : null, c = j ? (j.b ? I.bowl(j.b, V) : V.set(j.n.x, j.n.y + 0.2, j.n.z)) : B.job ? V.set(B.get(B.job.id).q.x, me.pos.y + 0.3, B.get(B.job.id).q.z) : null; if (!c) { spot = null; return null; } const at = c.clone(), s = j?.spot || (j?.b && I.front(j.b)) || me.pos, h = s.heading ?? me.heading;
    if (!spot) { let best = 1e9; const way = H.side; for (const [a0, r] of [[1.25, 1.15], [1.0, 1.4], [1.6, 1.3], [-1.25, 1.2], [-1.6, 1.4], [2.2, 1.5], [-2.2, 1.5], [1.9, 1.2]]) { if (way && a0 < 0) continue; const a = way ? -a0 * way : a0; const x = s.x + Math.sin(h - a) * r, z = s.z + Math.cos(h - a) * r; if ((j?.n && Math.hypot(x - j.n.x, z - j.n.z) < j.n.r + 0.4) /* (not on the nest) */ || isle.waterDepthAt(x, z) > 0.4 || ways.near(x, z).some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.45)) continue; const d = Math.hypot(x - partner.pos.x, z - partner.pos.z) + (!way && a < 0 ? 3 : 0); if (d < best) { best = d; spot = [x, z]; } } spot ||= [partner.pos.x, partner.pos.z]; }
    const face = Math.atan2(at.x - partner.pos.x, at.z - partner.pos.z), d = Math.hypot(spot[0] - partner.pos.x, spot[1] - partner.pos.z), way = j?.b ? behindYou({ x: me.pos.x, z: me.pos.z, heading: s.heading ?? me.heading }, [partner.pos.x, partner.pos.z], spot) : spot; return d > 0.25 ? { to: way, v: Math.min(2, 0.4 + d * 1.2), face, look: d > 1 ? null : at } : { to: null, v: 0, face, look: at };
  }

  // ── each frame ──
  function near(dt) {
    if ((looked -= dt) > 0) return; looked = 0.5; if (!isle.nests.kept && (day() >= EGG.from || G.address?.get('nests'))) isle.nests.keep(true); const sc = G.scare?.() || 'friendly'; isle.nests.how(sc === 'friendly' ? 'friendly' : 'stern'); isle.nests.bare(S.all('incubator').map((b) => { const p = b.to(0, 0, 0.75, V); return { x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100, r: 2.1 }; }));
    for (const n of isle.nests.near(me.pos.x, me.pos.z, 60)) if (n.kept && !seen.has(n.id) && Math.hypot(n.x - me.pos.x, n.z - me.pos.z) < n.r + (EGGS[n.kind].meat ? PARENT.kinds[n.kind].sees * RAID.seen : EGG.seen)) { seen.add(n.id); carry.map?.mark?.('nest ' + n.kind, { x: n.x, z: n.z, kind: 'nest', name: n.name + ' nest' }); if (!had.nest) { had.nest = true; carry.word('A ' + n.name + ' nest'); } saved(); }
  }
  for (const n of isle.nests.all) if (seen.has(n.id)) carry.map?.mark?.('nest ' + n.kind, { x: n.x, z: n.z, kind: 'nest', name: (isle.nests.of(n.id)?.name || name(n.kind, 0)) + ' nest', quiet: true });
  // (free ground beside you: nothing standing there, no water; at the lab's door while you are in the lab)
  function beside() { if (atLab(G.lab, me.pos)) return doorSpot(G.lab); for (let i = 0; i < 16; i++) { const a = me.heading + Math.PI / 2 + i * Math.PI / 4, r = i < 8 ? 1.3 : 2.2, x = me.pos.x + Math.sin(a) * r, z = me.pos.z + Math.cos(a) * r; if (!atLab(G.lab, { x, z }) && isle.waterDepthAt(x, z) < 0.1 && !ways.near(x, z).some((s) => inside(s, x, z, 0.35)[0] > 0)) return { x, z }; } return { x: me.pos.x + 1, z: me.pos.z + 1 }; }
  function trial(dt) {
    if ((wait -= dt) > 0) return; const off = +(G.address?.get('power') || 0) > 0 && S.all('incubator')[0]; if (off && !S.powered(off) && ++asked < 5) { G.of.power?.want?.(off.id, true); wait = 0.4; return; }          // (?built=incubator with ?power: switched on as well)
    const [k, q] = (G.address?.get('egg') || '').split(':'), [bk, bg] = (G.address?.get('baby') || '').split(':'); if (EGGS[k] && !tries) { const b = S.all('incubator').find((c) => !c.data.egg); if (b && q != null) b.data.egg = { kind: k, form: formOf(k), sex: 1, warm: likes(k, 1), gone: EGGS[k].days * +q, turned: +q >= 1 ? day() : 0, roll: 0, token: k + '-try' + Math.floor(Math.random() * 1e6) }; else E.give(k, formOf(k)); }
    given = !EGGS[bk] || Object.keys(kin).length > 0; if (!given) { wait = 4; tries++; const w = beside(); isle.nests.hatch({ token: 'try' + Math.floor(Math.random() * 1e6), kind: bk, form: formOf(bk), sex: 1, x: w.x, z: w.z, heading: 0, who: 0, grow: +(bg || 0) }); if (tries > 3) given = true; }
  }
  function step(dt) {
    if (!given) trial(dt); near(dt); raid.step(dt); kept(dt); I.step(dt); page.step(dt); B.step(dt); H.step(dt); if (H.asks && at() && !carry.open) gather.sign = { key: input.touch ? 'Tap' : 'E', text: 'Pick it up', dull: false, up: 0, aside: 0, at: H.over(new THREE.Vector3()) };
    if (arms) {
      // (put down on the cot, and up from it again beside it: the arms are told where the chest is now, and nobody sees the egg while nobody sees you)
      if (['dark', 'wake', 'up'].includes(G.of?.danger?.K?.on)) hold(dt);
      arms.t += dt * 1; if (!mesh) mesh = egg(arms.kind); const p = L.mid(V), k = smooth(L.k), q = EGGS[arms.kind]; if (J && J.what === 'take' && J.state === 'up') { mesh.position.lerp(p, clamp(J.t / 0.25)); } else if (k > 0.3) mesh.position.copy(p); else mesh.position.copy(L.chest(W)); mesh.rotation.set(0, me.heading, Math.PI / 2 - 0.12, 'YXZ'); mesh.visible = me.c.root.visible;
      const w = warmth(arms.t); if (w < EGG.cold && (warned -= dt) <= 0) { warned = 45; carry.word('Keep it warm'); }
    }
    for (const b of S.all('incubator')) { const e = b.data.egg; if (!e || left(e) > 0 || e.sex === null) { b.due = 0; continue; } H.ready(b, dt); if (I.page.open && I.at === b && !H.on) I.page.show(false); /* (its page was open as its time came: you see it hatch) */ const f = I.front(b); if (begins({ on: H.on, job: J || B.job, arms, open: carry.open, busy: gather.busy || !!tame.mount?.on, may: G.may(), far: Math.hypot(f.x - me.pos.x, f.z - me.pos.z), speed: me.speed })) { if (carry.hand) carry.hold(null); if (cried) { cried = false; carry.tell(''); } /* (you see it now: the words would wait behind it, and come when it is over) */ H.begin(b); }
      // (once: right before it you see it, and your partner says so as the shell cracks (hatch.js); from anywhere else you are told, when a moment has gone by and it has not begun, and not in your sleep)
      b.due = (b.due || 0) + dt; const word = tells({ told: e.told, on: H.on, here: H.b === b, due: b.due, may: G.may() && !G.of.danger?.holds }); if (!word) continue; e.told = true; if (word === 'say') { carry.tell('An egg is hatching'); cried = true; sounds.say?.('its hatching', { at: () => partner.pos }); } saved(); }
    if (H.on) { const f = I.front(H.b), c = carriedOff({ on: true, waits: H.job.wait, held: H.held, far: Math.hypot(f.x - me.pos.x, f.z - me.pos.z) }); if (c) { me.moves.look = null; if (J && J.what === 'watch') J = null; if (c === 'end') H.leave(); else H.wait(true); } }
  }
  return {
    E, I, B, H, L, page, more, CUE, kin, raid, /* (whose parent comes to your fence that night, on Scary: danger.js) */ owed: (d) => raid.owed(d),
    // the view from above is wanted: the pages shut, the question away, the hands let go of. What is in your arms is in your arms, what is in the incubator lies there; an egg that hatches waits for you, or, if it is out of its shell, there is no such view now
    aside() { const some = I.page.open || page.open || !!J || at() || !!B.job; if (I.page.open) I.page.show(false); if (page.open) page.show(false); if (ask.isOpen && (J || B.job)) ask.shut(); if (H.on && !H.held) { H.wait(true); me.moves.look = null; } if (B.job) B.end(); if (J) { if (J.what === 'take' && !arms) leave(); J = null; } return some; }, get holds() { return H.on && H.held; }, above(dt) { I.page.step(dt); } /* (the island stands still up there, and so do the eggs' days) */, get busy() { return I.page.open || page.open; }, keys() { I.page.keys(); page.keys(); }, step, draw(r) { I.page.draw(r); page.draw(r); },
    plain: () => ({ v: 1, ...R.plain(), seen: [...seen], last, told, nest: !!had.nest, owed: raid.plain(), ...(arms ? { arms: { kind: arms.kind, form: arms.form, t: Math.round(arms.t) } } : {}), babies: B.plain() }),
  };
}
