// A meat eater that comes to trust you (hunters.js, hunterrules.js): with no dart and no meat a run is the same run; darts slow it by degrees and it lies down with the last, hunts nobody meanwhile, and they wear off; asleep it wakes by itself, as
// wild as before, and no meat and no Friendly makes a wild one yours (MEAT.wildWon false); with that rule on, to meat laid by its nose; it eats, goes its way, and hunts you never again; so many meals by its size till it is yours; on Friendly it takes meat from you as it is, and no dart does anything; one of
// yours goes to meet what comes to the wall and roars, and they run; it eats none of your animals; it is found again when the game is opened again.
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { loadLand } from '../island.js?v=34'; import { makeSim } from '../sim.js?v=53'; import { SPECIES } from '../species.js?v=39'; import { TPD, TICK } from '../world.js?v=38'; import { REST, STALK, CHASE, FIGHT } from '../animals.js?v=41';
import { tellFolk, folkNow, keepFolk, whyNot } from '../tame.js?v=10'; import { tellMind, MIND } from '../people.js?v=12'; import { changeFence } from '../fence.js?v=1'; import { MEAT, mealsOf, piecesOf, lbOf } from '../hunterrules.js?v=2'; import { dartsFor, DART } from '../../dino/darts.js?v=4'; import { LANDING } from '../../dino/clearing.js?v=2';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../lands', import.meta.url))), H = L.world / 2, C = LANDING[0], B = { x: C.x + H, y: C.z + H }, NIGHT = Math.round(TPD * 0.62), DAY = Math.round(TPD * 0.2);
const begin = (seed = 1, to = DAY, scare = 'adventure') => { const s = makeSim({ seed, world: { clearing: { x: C.x, z: C.z, r: 12.5 } } }, { land: L }); s.runTo(to); tellMind(s, { scare, base: { x: B.x, y: B.y, r: 13.5, cut: 1 }, people: [null, null] }); return s; };
const kind = (a) => SPECIES[a.k].id, one = (s, id, n = 0) => s.animals.filter((a) => a.alive && a.grow >= 1 && kind(a) === id).sort((p, q) => p.id - q.id)[n];
const sum = (sim) => { let h = 2166136261; for (const x of sim.pack()) { const v = Math.fround(x) * 1000 | 0; h = Math.imul(h ^ v, 16777619) >>> 0; } return h + ':' + sim.animals.length + ':' + sim.rng.next(); };
function run(s, secs, each = null) { const log = []; let seen = s.folk ? s.folk.n : 0; for (let i = 0; i < secs / TICK; i++) { s.runTo(s.tick + 1); if (s.folk) for (const e of s.folk.log) if (e.n > seen) { seen = e.n; log.push(e); } if (each && each(i * TICK, log) === false) break; } return log; }
const shoot = (s, a, n, p) => tellFolk(s, { dart: { id: a.id, n, need: dartsFor(a.m), x: p[0], y: p[1] } }), what = (log, w) => log.filter((e) => e.what === w);
// (put to sleep at once, and lying there)
const asleep = (s, a, p) => { shoot(s, a, dartsFor(a.m), p); run(s, 50, () => a.tm.ph !== 'asleep'); assert.equal(a.tm.ph, 'asleep'); assert.equal(a.state, REST); };
const nose = (a, off) => [a.x + Math.cos(a.h) * (a.len / 2 + off), a.y + Math.sin(a.h) * (a.len / 2 + off)];
let heaps = 0;
// (the way a wild one was won, kept behind the rule: these run with it on)
const won = (name, fn) => test('with wild ones to be won: ' + name, () => { MEAT.wildWon = true; try { fn(); } finally { MEAT.wildWon = false; } });
// (one meal: laid before it, or held out; you a step behind it; till it has eaten)
function meal(s, a, { good = 'meat', secs = 90, off = 4, hand = a.m <= MEAT.byHand, n = piecesOf(a.m) } = {}) {
  const f = nose(a, off), p = nose(a, off + (hand ? 0.6 : 2.2)), id = 'm' + heaps++; tellFolk(s, { people: [[p[0], p[1], 0]], food: { id, kind: hand ? 'hand' : 'heap', good, x: f[0], y: f[1], n, forId: a.id, wx: -Math.cos(a.h), wy: -Math.sin(a.h) } });
  const log = run(s, secs, (t, l) => !l.some((e) => e.id === a.id && e.what === 'ate')); tellFolk(s, { gone: id }); return log.filter((e) => e.id === a.id);
}

test('with no dart in any and no meat laid, a run is the same run; a dart does nothing to a plant eater', () => {
  const X = begin(1), Y = begin(1), h = Y.animals.find((a) => kind(a) === 'horned'); for (const s of [X, Y]) tellFolk(s, { people: [[B.x, B.y, 0]] }); shoot(Y, h, 3, [h.x + 5, h.y]); assert.equal(h.tm, null); X.runTo(X.tick + TPD); Y.runTo(Y.tick + TPD); assert.equal(sum(Y), sum(X));
});
test('how much each kind eats, and how many meals it wants: a raptor 3, the biggest 6, none more; the darts by the same weight', () => {
  const s = begin(1), r = one(s, 'raptor'), m = one(s, 'midhunter'), t = one(s, 'tyrant'); assert.deepEqual([r, t].map((a) => mealsOf(a.m)), [3, 6]); assert.ok(mealsOf(m.m) > 3 && mealsOf(m.m) < 6); assert.equal(piecesOf(r.m), 1); assert.ok(piecesOf(t.m) >= 3); assert.equal(dartsFor(r.m), 1); assert.ok(dartsFor(t.m) >= 6); assert.equal(piecesOf(9000 / 2.20462 * 1), Math.round(9000 / MEAT.share)); assert.equal(mealsOf(90000), MEAT.meals.most); assert.ok(lbOf(t.m) > 9000 && DART);
});
test('each dart makes a big one slower; with the last it lies down where it is, not before; it hunts nobody all the while', () => {
  for (const seed of [1, 2, 3]) {
    const s = begin(seed, NIGHT), a = one(s, 'tyrant'), need = dartsFor(a.m), p = [a.x + 14, a.y, 0, 0, 0]; tellMind(s, { people: [p] }); tellFolk(s, { people: [[p[0], p[1], 0]] }); let left = 1;
    for (let i = 1; i <= need; i++) { shoot(s, a, 1, p); run(s, 6, () => { assert.equal(a.mi, null, 'it has somebody in mind with darts in it'); assert.ok(![STALK, CHASE, FIGHT].includes(a.state)); }); if (i < need) { assert.notEqual(a.state, REST, 'lies already at ' + i); assert.ok(a.sl < left && a.sl > 0.2, i + ': ' + a.sl); left = a.sl; assert.equal(whyNot(a, s), 'drowsy'); } }
    run(s, 50, () => a.tm.ph !== 'asleep'); assert.equal(a.tm.ph, 'asleep'); assert.equal(a.state, REST); assert.equal(whyNot(a, s), 'sleeps'); const x = a.x, y = a.y; run(s, 60); assert.ok(Math.hypot(a.x - x, a.y - y) < 0.05, 'it lies still'); const m = folkNow(s).mine.find((q) => q.id === a.id); assert.ok(m.meat && m.slp > 0);
  }
});
test('one with all its darts in it while it stands in a river goes to the bank first, and lies down on dry ground', () => {
  let n = 0; for (const [id, seed] of [['raptor', 1], ['raptor', 2], ['midhunter', 1]]) { const s = begin(seed), a = one(s, id), w = s.world; let at = null; for (let i = 0; i < 40000 && !at; i++) { const x = 200 + (i * 37.3) % (w.width - 400), y = 200 + (i * 91.7) % (w.height - 400), d = w.depthAt(x, y); if (d > 0.4 && d < 1.6 && w.canWalk(x, y, a) && w.canWalk(x + 6, y, a) && w.canWalk(x - 6, y, a)) at = [x, y]; } assert.ok(at); a.x = at[0]; a.y = at[1]; a.route = null;
    tellFolk(s, { people: [[a.x + 9, a.y, 0]] }); shoot(s, a, dartsFor(a.m), [a.x + 9, a.y]); run(s, 60, (t, l) => !what(l, 'asleep').length); assert.equal(a.tm.ph, 'asleep', id); assert.ok(w.depthAt(a.x, a.y) <= 0.05, id + ' lies in ' + w.depthAt(a.x, a.y)); n++; } assert.equal(n, 3);
});
test('the darts wear off when no more come, and one that slept its time out is as wild as before: nothing is kept of either', () => {
  const s = begin(2), a = one(s, 'midhunter'), p = [a.x + 14, a.y, 0]; tellFolk(s, { people: [p] }); if (dartsFor(a.m) > 1) { shoot(s, a, 1, p); run(s, MEAT.dart.holds - 4); assert.ok(a.tm.dz >= 1); run(s, MEAT.dart.off + 30); assert.equal(a.tm, null, 'worn off'); assert.equal(a.sl, 1); }
  asleep(s, a, p); let up = 0; const log = run(s, MEAT.dart.sleeps + 60, (t, l) => { if (!up && l.some((e) => e.what === 'wakes')) up = t; }); assert.ok(up > MEAT.dart.sleeps * 0.9 && up < MEAT.dart.sleeps * 1.1, 'slept ' + up); assert.equal(what(log, 'wakes')[0].meal, false); assert.equal(a.tm, null); assert.equal(a.sl, 1);
});
won('meat by its nose wakes it once you have stepped back: it eats, goes its way, and never has you in mind again; far from its nose it sleeps on', () => {
  for (const id of ['raptor', 'midhunter', 'tyrant']) {
    const s = begin(3, NIGHT), a = one(s, id), p0 = [a.x + 14, a.y, 0]; asleep(s, a, p0); const far = nose(a, MEAT.nose + 3); tellFolk(s, { food: { id: 'far', kind: 'heap', good: 'meat', x: far[0], y: far[1], n: 3 } }); assert.equal(what(run(s, 12), 'smells').length, 0); tellFolk(s, { gone: 'far' });
    const f = nose(a, 0.4), by = nose(a, 1), back = nose(a, 3.4); tellFolk(s, { people: [[...by, 0]], food: { id: 'n', kind: 'heap', good: 'meat', x: f[0], y: f[1], n: piecesOf(a.m), forId: a.id } }); let log = run(s, 4); assert.equal(what(log, 'smells').length, 1); assert.equal(what(log, 'wakes').length, 0, 'not with you at its nose');
    tellFolk(s, { people: [[...back, 0]] }); log = run(s, 60, (t, l) => !what(l, 'ate').length); assert.ok(what(log, 'wakes')[0].meal); assert.equal(what(log, 'ate').length, 1, id + ' ate'); assert.equal(what(log, 'ate')[0].good, 'meat'); assert.ok(Math.abs(a.tm.trust - 1 / mealsOf(a.m)) < 0.01, a.tm.trust); const x = a.x, y = a.y; tellFolk(s, { gone: 'n' }); let went = 0; run(s, 45, () => { went = Math.max(went, Math.hypot(a.x - x, a.y - y)); }); assert.ok(went > (id === 'tyrant' ? 1.5 : 6), id + ' goes its way');
    // (and by night, with you out there before it: the rest of its kind may, it does not)
    tellMind(s, { people: [[...nose(a, 12), 0, 0, 0]] }); run(s, 200, () => { assert.equal(a.mi, null); });
  }
});
won('awake, one that knows you takes the rest of its meals, meat or fish, from the ground, and then it is yours', () => {
  for (const [id, good] of [['raptor', 'fish'], ['midhunter', 'meat'], ['tyrant', 'meat']]) {
    const s = begin(1), a = one(s, id), need = mealsOf(a.m); asleep(s, a, [a.x + 14, a.y, 0]); const f = nose(a, 0.4), p = nose(a, 3.4); tellFolk(s, { people: [[...p, 0]], food: { id: 'n', kind: 'heap', good, x: f[0], y: f[1], n: piecesOf(a.m), forId: a.id } }); run(s, 60, (t, l) => !what(l, 'ate').length); tellFolk(s, { gone: 'n' }); run(s, 50);
    let had = 1, tries = 0; while (!a.tm.tame && tries++ < 20) { if (whyNot(a, s)) { run(s, 20); continue; } const l = meal(s, a, { good }); had += what(l, 'ate').length; run(s, 8); } assert.equal(a.tm.tame, true, `${id}: ${had} of ${need}, trust ${a.tm.trust}`); assert.equal(had, need, id);
  }
});
won('on Friendly a dart does nothing, and a hunter takes meat from you as it is; on Adventure a wild one does not', () => {
  const s = begin(1, DAY, 'friendly'), a = s.animals.find((q) => q.alive && q.grow >= 1 && kind(q) === 'raptor' && whyNot(q, s) === ''); assert.ok(a, 'one that would take it'); shoot(s, a, 1, [a.x + 9, a.y]); assert.equal(a.tm, null); let had = 0; for (let i = 0; i < 20 && !(a.tm && a.tm.tame); i++) { if (whyNot(a, s)) { run(s, 20); continue; } had += what(meal(s, a, { good: 'fish' }), 'ate').length; run(s, 8); } assert.equal(had, 3); assert.ok(a.tm.tame);
  const w = begin(1), b = one(w, 'raptor'); assert.equal(whyNot(b, w), 'meat'); assert.equal(what(meal(w, b, { secs: 20 }), 'ate').length, 0);
});
const tame = (s, a, order = null) => { tellFolk(s, { own: a.id }); assert.ok(a.tm && a.tm.tame); if (order) tellFolk(s, { order: { id: a.id, what: order } }); };
test('one of yours at the wall goes to meet a pack, roars, and they run; without it they are at the fence much longer', () => {
  const R = 19, out = []; for (const seed of [1, 2, 3]) for (const mine of [false, true]) {
    const s = begin(seed, NIGHT), put = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * Math.PI, b = (i + 1) / 40 * 2 * Math.PI; put.push(['f1.' + i, C.x + Math.cos(a) * R, C.z + Math.sin(a) * R, C.x + Math.cos(b) * R, C.z + Math.sin(b) * R, 0.12, false]); } changeFence(s, { put });
    if (mine) { const a = one(s, 'midhunter'); a.x = B.x + 15.2; a.y = B.y; tame(s, a, 'stay'); } tellMind(s, { call: { kind: 'raptor', n: 3 } }); const ids = s.minds.mine.map((a) => a.id); let near = 0; let ran = 0, told = s.minds.n; let read = 0; const far = []; const log = run(s, 420, (t, l) => { for (const a of s.minds.mine) if (ids.includes(a.id) && Math.hypot(a.x - B.x, a.y - B.y) < R + 6) near++; const off = s.minds.log.filter((e) => e.n > told && e.what === 'off' && e.why === 'guard').length; told = s.minds.n; ran += off; for (; read < l.length; read++) if (l[read].what === 'roars') { const e = l[read]; const g = s.animals.find((q) => q.id === e.id), d = Math.min(...s.minds.mine.filter((q) => ids.includes(q.id) && q.mi).map((q) => Math.hypot(q.x - g.x, q.y - g.y) - (q.len + g.len) / 2)); if (d > MEAT.guard.carries + 2) far.push(Math.round(d)); } }); out.push(near); if (mine) { assert.ok(what(log, 'meets').length >= 1, 'goes to meet them'); assert.ok(what(log, 'roars').length >= 1, 'roars'); assert.ok(ran >= 3, `seed ${seed}: ${ran} ran`); assert.deepEqual(far, [], `seed ${seed}: it roared at them before they could hear it, metres off`); }
  }
  assert.ok(out[1] + out[3] + out[5] < 0.5 * (out[0] + out[2] + out[4]), 'near the fence, half seconds without and with: ' + out);
});
test('it eats nothing of yours, and yours are not afraid of it for long', () => {
  const s = begin(1), h = one(s, 'horned'), a = one(s, 'tyrant'); a.x = h.x + 12; a.y = h.y; tellFolk(s, { people: [[h.x, h.y + 4, 0]] }); tame(s, h, 'stay'); tame(s, a, 'stay'); run(s, MEAT.shy + 5); let runs = 0; const hp = h.health; run(s, 400, () => { if (h.threat === a) runs++; assert.notEqual(a.target, h); }); assert.equal(runs, 0); assert.ok(h.alive && a.alive && h.health >= hp - 1e-6);
});
test('it does not go hungry with you: it eats of the meat in the trough, and lives', () => {
  const s = begin(2), a = one(s, 'raptor'); a.x = B.x + 24; a.y = B.y; tellFolk(s, { people: [[B.x + 20, B.y, 0]] }); tame(s, a, 'stay'); tellFolk(s, { food: { id: 't1meat', kind: 'trough', good: 'meat', x: a.x + 5, y: a.y, n: 40 } }); a.energy = a.eMax * 0.3; const log = run(s, 1800); assert.ok(what(log, 'ate').filter((e) => e.id === a.id).length >= 1, 'from the trough'); assert.ok(a.alive && a.energy > a.eMax * 0.3);
});
won('one that knows you, and one that is yours, are found again when the game is opened again', () => {
  const s = begin(1), a = one(s, 'raptor'); asleep(s, a, [a.x + 14, a.y, 0]); const f = nose(a, 0.4), p = nose(a, 3.4); tellFolk(s, { people: [[...p, 0]], food: { id: 'n', kind: 'heap', good: 'meat', x: f[0], y: f[1], n: 1, forId: a.id } }); run(s, 60, (t, l) => !what(l, 'ate').length); run(s, 50); const t = one(s, 'tyrant'); tame(s, t); const kept = JSON.parse(JSON.stringify(keepFolk(s))); assert.equal(kept.length, 2); const w = makeSim({ seed: 1, world: { clearing: { x: C.x, z: C.z, r: 12.5 }, tame: kept } }, { land: L }), q = w.animals.find((b) => b.id === a.id), u = w.animals.find((b) => b.id === t.id); assert.ok(!q.tm.tame && Math.abs(q.tm.trust - a.tm.trust) < 0.002); assert.ok(u.tm.tame); assert.equal(whyNot(q, w) === 'meat', false);
});
test('a raptor out of an egg that hatched with you, grown up, is one of yours from the start: it eats the meat you lay down, hunts nobody of yours, and goes to meet what comes to the wall', () => {
  const s = begin(1, NIGHT), x = B.x + 15, y = B.y; tellFolk(s, { people: [[B.x + 11, y, 0], [B.x + 10, y + 2, 0]], eggs: { hatch: { token: 'r1', kind: 'raptor', form: 0, sex: 1, x, y, h: 0 } } }); const a = s.animals[s.animals.length - 1]; assert.ok(a.tm.tame); assert.equal(kind(a), 'raptor');
  a.grow = 0.9999; a.growK = 1; a.energy = a.eMax * 0.9; for (let i = 0; i < 400 && a.grow < 1; i++) run(s, 2); assert.equal(a.grow, 1); tellFolk(s, { eggs: { led: { id: a.id, on: false } } }); assert.ok(a.m > 30, 'as heavy as a grown one: ' + a.m); a.energy = a.eMax * 0.5; run(s, 5); if (a.tm.rest) a.tm.rest = 0;
  let had = 0; for (let i = 0; i < 10 && !had; i++) { if (whyNot(a, s)) { run(s, 10); continue; } had = what(meal(s, a, { good: 'meat', off: 2 }), 'ate').length; } assert.equal(had, 1, 'ate what you laid down: ' + whyNot(a, s)); assert.ok(!folkNow(s).mine.find((q) => q.id === a.id).byHand, 'none of them eats from a hand');
  tellFolk(s, { people: [[B.x + 2, y, 0], [B.x + 2, y + 2, 0]] }); tellMind(s, { people: [[B.x + 2, y, 0, 0, 0], [B.x + 2, y + 2, 0, 0, 0]] }); a.x = x; a.y = y; tellFolk(s, { order: { id: a.id, what: 'stay' } }); tellMind(s, { call: { kind: 'raptor', n: 3 } }); const log = run(s, 420, () => { assert.equal(a.mi, null, 'it has you in mind'); }); assert.ok(a.alive); assert.ok(what(log, 'meets').some((e) => e.id === a.id), 'goes to meet them');
});
won('a plant eater that only stands about does not drive one from the meat you laid, nor does another that runs from it', () => {
  for (const seed of [1, 2, 3]) for (const d of [8, 15]) {
    const s = begin(seed, DAY), a = one(s, 'raptor'); shoot(s, a, 1, [a.x + 14, a.y]); run(s, 50, () => a.tm.ph !== 'asleep'); const h = one(s, 'horned'); h.x = a.x + 2; h.y = a.y + d; h.route = null; const f = nose(a, 0.4), p = nose(a, 3.4);
    tellFolk(s, { people: [[...p, 0]], food: { id: 'n', kind: 'heap', good: 'meat', x: f[0], y: f[1], n: 1, forId: a.id } }); tellMind(s, { people: [[...p, 0, 0, 0], null] }); const log = run(s, 40, (t, l) => { h.x = a.x + 2; h.y = a.y + d; return !what(l, 'ate').length; }); assert.equal(what(log, 'ate').length, 1, seed + ', ' + d);
  }
});
test('a wild one is never won: no meat wakes it, none is taken from you awake, asleep, by day or on Friendly; one that is yours in an older saved game stays yours and eats what you lay down', () => {
  assert.equal(MEAT.wildWon, false); assert.equal(MEAT.byHand, 0);
  for (const id of ['raptor', 'tyrant']) { const s = begin(3, NIGHT), a = one(s, id); asleep(s, a, [a.x + 14, a.y, 0]); const f = nose(a, 0.4), back = nose(a, 3.4); tellFolk(s, { people: [[...back, 0]], food: { id: 'n', kind: 'heap', good: 'meat', x: f[0], y: f[1], n: piecesOf(a.m), forId: a.id } }); const log = run(s, MEAT.dart.sleeps + 60); assert.equal(what(log, 'smells').length + what(log, 'ate').length, 0, id); assert.equal(what(log, 'wakes')[0].meal, false); assert.equal(a.tm, null, id + ' is as wild as before'); }
  const s = begin(1, DAY, 'friendly'), a = one(s, 'raptor'); assert.equal(whyNot(a, s), 'meat'); assert.equal(what(meal(s, a, { secs: 20 }), 'ate').length, 0); assert.ok(a.tm === null || !(a.tm.trust > 0));
  // (what an older game kept: one won, one half won. The first eats; the second lets you be, and takes nothing more)
  const o = begin(1), t = one(o, 'tyrant'), h = one(o, 'raptor'); tame(o, t); MEAT.wildWon = true; try { asleep(o, h, [h.x + 14, h.y, 0]); const f = nose(h, 0.4), p = nose(h, 3.4); tellFolk(o, { people: [[...p, 0]], food: { id: 'n', kind: 'heap', good: 'meat', x: f[0], y: f[1], n: 1, forId: h.id } }); run(o, 60, (q, l) => !what(l, 'ate').length); run(o, 50); } finally { MEAT.wildWon = false; } assert.ok(h.tm.trust > 0.3);
  const w = makeSim({ seed: 1, world: { clearing: { x: C.x, z: C.z, r: 12.5 }, tame: JSON.parse(JSON.stringify(keepFolk(o))) } }, { land: L }); tellMind(w, { scare: 'adventure', people: [null, null] }); const T = w.animals.find((b) => b.id === t.id), R = w.animals.find((b) => b.id === h.id); assert.ok(T.tm.tame && !R.tm.tame); assert.equal(whyNot(R, w), 'meat'); T.energy = T.eMax * 0.4; run(w, 5); let had = 0; for (let i = 0; i < 12 && !had; i++) { if (whyNot(T, w)) { run(w, 10); continue; } had = what(meal(w, T), 'ate').length; } assert.equal(had, 1, 'fed from the ground: ' + whyNot(T, w));
  tellMind(w, { people: [[...nose(R, 12), 0, 0, 0]] }); run(w, 60, () => { assert.equal(R.mi, null, 'the half won one has you in mind'); });
});
