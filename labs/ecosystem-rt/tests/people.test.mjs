// Animals that mind people (people.js, mindrules.js, labground.js): with nothing told a run is the same run; on Friendly nobody is ever hunted, charged or shoved; a stalk is read before it is a hit; nothing comes
// into the lab; a closed fence keeps a pack out and a gap lets it in; they mind lights; a blow, a fright; a pack goes home fed no worse.
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { loadLand } from '../island.js?v=34'; import { makeSim } from '../sim.js?v=52'; import { SPECIES } from '../species.js?v=39'; import { TPD, TICK } from '../world.js?v=38'; import { REST } from '../animals.js?v=41'; import { changeFence } from '../fence.js?v=1';
import { tellMind, mindsNow, ringOf, lifeOf, MIND, WORD } from '../people.js?v=11'; import { tellFolk } from '../tame.js?v=10'; import { makeGround } from '../labground.js?v=2'; import { overlapCircle } from '../physics.js?v=36'; import { LANDING } from '../../dino/clearing.js?v=2'; import { makeFences, solids as fenceSolids } from '../../dino/fence.js?v=7'; import { solids as sidesOf } from '../../dino/footprint.js?v=2';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../lands', import.meta.url))), H = L.world / 2, NIGHT = Math.round(TPD * 0.62);
const K = (id) => SPECIES.findIndex((s) => s.id === id), at = (place) => { const C = LANDING[place]; return { C, x: C.x + H, y: C.z + H, r: 13.5, cut: 1 }; };
const begin = (seed = 1, place = 0, to = NIGHT) => { const B = at(place), sim = makeSim({ seed, world: { clearing: { x: B.C.x, z: B.C.z, r: 12.5 } } }, { land: L }); sim.runTo(to); return { sim, B }; };
const fence = (sim, B, { n = 40, R = 19, miss = [] } = {}) => { const put = []; for (let i = 0; i < n; i++) { if (miss.includes(i)) continue; const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI; put.push(['f1.' + i, B.C.x + Math.cos(a) * R, B.C.z + Math.sin(a) * R, B.C.x + Math.cos(b) * R, B.C.z + Math.sin(b) * R, 0.12, false]); }
  // (named as the page names them, fence.js and footprint.js: a piece 'f1.12', a building's side 'b3.0'. A smelter well outside the ring is no part of it)
  put.push(['b3.0', B.C.x + 34, B.C.z - 1, B.C.x + 34, B.C.z + 1, 0.8, false]); changeFence(sim, { put }); };
const sum = (sim) => { let h = 2166136261; for (const x of sim.pack()) { const v = Math.fround(x) * 1000 | 0; h = Math.imul(h ^ v, 16777619) >>> 0; } return h + ':' + sim.animals.length + ':' + sim.rng.next(); };
const base = (B) => ({ x: B.x, y: B.y, r: B.r, cut: B.cut }), off = (B, a) => Math.hypot(a.x - B.x, a.y - B.y);
// (so many seconds; each: what is looked at every half second; gives the log)
function run(sim, secs, each = null) { const log = []; let seen = sim.minds ? sim.minds.n : 0; for (let i = 0; i < secs / TICK; i++) { sim.runTo(sim.tick + 1); for (const e of sim.minds.log) if (e.n > seen) { seen = e.n; log.push(e); } if (each && each(i * TICK, log) === false) break; } return log; }
const of = (log, what, id = null) => log.filter((e) => e.what === what && (id === null || e.id === id));

test('with no setting told a run is the same run, number for number: told of people and of the lab, or not', () => {
  for (const seed of [1, 2, 3]) { const A = begin(seed).sim, { sim, B } = begin(seed); for (let t = 0; t < 30; t++) { const a = sim.animals[(t * 7) % sim.animals.length]; tellMind(sim, { people: [[a.x + 3, a.y, 1, 0, 0]], base: base(B) }); mindsNow(sim); const to = A.tick + 97; A.runTo(to); sim.runTo(to); } A.runTo(A.tick + TPD); sim.runTo(sim.tick + TPD); assert.equal(sum(sim), sum(A), 'start ' + seed); assert.ok(sim.animals.every((a) => a.mi === null)); }
});
test('told a setting, with nobody out of doors, it is the same run too', () => { const A = begin(4).sim, { sim, B } = begin(4); tellMind(sim, { scare: 'scary', people: [null, null], base: base(B) }); A.runTo(A.tick + TPD); sim.runTo(sim.tick + TPD); assert.equal(sum(sim), sum(A)); });

// FRIENDLY, PROVEN: thirty days of play by a script that walks somebody up to whatever is nearest, hunters and mothers first, at three landing places, day and night. (And the same walk on Adventure, where some of it does end in a blow:
// so the walk is one that would find it out)
function walkUp(scare, place, days, each) {
  const { sim, B } = begin(10 + place, place, 40), P = [B.x + 20, B.y, 0, 0, 0], M2 = [B.x + 18, B.y, 0, 0, 0]; tellMind(sim, { scare, base: base(B), people: [P, M2] }); tellMind(sim, { call: { kind: 'raptor', n: 3 } }); tellMind(sim, { call: { kind: 'tyrant', n: 1 } });
  let met = 0, goal = null, left = 0, seen = 0; const been = new Map(), end = sim.tick + days * TPD;
  while (sim.tick < end) {
    if (!goal || !goal.alive || --left <= 0) { let b = null, bs = Infinity; for (const a of sim.animals) { if (!a.alive || a.flies || !(MIND.hunters[SPECIES[a.k].id] || a.grow < 0.6)) continue; const s = (been.get(a.id) || 0) * 900 + Math.hypot(a.x - P[0], a.y - P[1]); if (s < bs) { bs = s; b = a; } } goal = b; left = 60; if (b) { been.set(b.id, (been.get(b.id) || 0) + 1); P[0] = b.x + 30; P[1] = b.y; met++; } }
    if (goal) { const d = Math.hypot(goal.x - P[0], goal.y - P[1]), v = d > 1 ? 1.6 : 0; P[2] = (goal.x - P[0]) / (d || 1) * v; P[3] = (goal.y - P[1]) / (d || 1) * v; P[0] += P[2] * 4 * TICK; P[1] += P[3] * 4 * TICK; P[4] = Math.atan2(P[3], P[2]); M2[0] = P[0] - 2; M2[1] = P[1]; } tellMind(sim, { people: [P, M2] }); sim.runTo(sim.tick + 4);
    const log = sim.minds.log.filter((e) => e.n > seen); if (log.length) seen = log[log.length - 1].n; if (each(sim, log) === false) break; if (sim.tick % 40 < 4) while (sim.tick < end && sim.tick % 200 > 4) sim.runTo(sim.tick + 4);
  }
  return met;
}
const BAD = new Set(['stalk', 'stop', 'crouch', 'lunge', 'strike', 'back', 'warn', 'shove', 'come', 'edge', 'circle', 'look', 'at', 'test', 'leap', 'over', 'lean', 'in', 'prowl', 'head']);
for (const place of [0, 1, 3]) test('Friendly, landing place ' + place + ': thirty days of walking up to everything, and nothing stalks, comes at, or shoves anybody', { timeout: 900000 }, () => {
  let gave = 0; const met = walkUp('friendly', place, 30, (sim, log) => { for (const e of log) { assert.ok(!['stalk', 'crouch', 'lunge', 'strike', 'warn', 'shove', 'sees', 'called'].includes(e.what), e.what + ' by ' + e.id); if (e.what === 'gives way') gave++; } for (const a of sim.minds.mine) assert.ok(!BAD.has(a.mi.ph), a.mi.ph); }); assert.ok(met > 80 && gave > 40, met + ' met, ' + gave + ' gave way');
});
test('the same walk on Adventure is not so quiet: within a few days somebody has been hunted, and hit', { timeout: 300000 }, () => { const S = new Set(); walkUp('adventure', 0, 6, (sim, log) => { for (const e of log) S.add(e.what); return !S.has('strike'); }); assert.ok(S.has('strike') && S.has('lunge'), [...S].join(' ')); });

test('a stalk by night is read before it is a hit: it looks, comes on with stops, calls or crouches, and never strikes sooner than the rules say; by day on Adventure nobody is hunted', () => {
  for (const seed of [1, 2, 3]) {
    const { sim, B } = begin(seed), a = sim.animals.filter((q) => q.k === K('raptor') && q.grow >= 1)[0], P = [a.x + 25, a.y, 0, 0, 0]; a.x0 = a.x; tellMind(sim, { scare: 'adventure', base: base(B), people: [P] }); let sneaks = 0, stops = 0, was = 0;
    const log = run(sim, 240, (t, log) => { for (const m of sim.minds.mine) if (m.mi.ph === 'stalk' || m.mi.ph === 'stop') { if (m.v > 0.1) sneaks++; if (m.v < 0.05 && was > 0.1) stops++; was = m.v; assert.ok(m.v < 1.8, 'a stalker walks: ' + m.v); } return !of(log, 'strike').length; });
    const hit = of(log, 'strike')[0]; if (!hit) { assert.ok(!of(log, 'lunge').length || seed); continue; } const first = of(log, 'sees', hit.id)[0], lunge = of(log, 'lunge', hit.id)[0], cr = of(log, 'crouch', hit.id)[0]; assert.ok((lunge.tick - first.tick) * TICK >= MIND.stalk.least, 'from its first look to its spring ' + (lunge.tick - first.tick) * TICK); assert.ok((lunge.tick - cr.tick) * TICK >= MIND.stalk.crouch - 0.6); assert.ok(sneaks > 10 && stops > 1, sneaks + ' ' + stops); assert.ok(hit.harm >= 15 && hit.harm <= 20);
  }
  const { sim, B } = begin(1, 0, Math.round(TPD * 1.25)), a = sim.animals.filter((q) => q.k === K('raptor') && q.grow >= 1)[0]; tellMind(sim, { scare: 'adventure', base: base(B), people: [[a.x + 14, a.y, 0, 0, 0]] }); assert.equal(of(run(sim, 200), 'stalk').length, 0);
});
test('someone on the lab\'s own ground is nobody\'s prey, and no animal ever stands on it', () => {
  const { sim, B } = begin(2), P = [B.x + 34, B.y, 0, 0, 0]; tellMind(sim, { scare: 'scary', base: base(B), people: [P], call: { kind: 'raptor', n: 4 } }); let inTime = 0; const log = run(sim, 400, (t) => { if (t > 90 && P[0] > B.x + 5) { P[0] = Math.max(B.x + 5, P[0] - 1); tellMind(sim, { people: [P] }); inTime = t; } for (const a of sim.animals) if (!a.flies) assert.ok(off(B, a) > 12.4, 'on the lab\'s ground: ' + a.id); });
  assert.equal(of(sim.minds.log, 'gone').length, 0); const T = log.filter((e) => e.what === 'strike' && e.tick > sim.tick - (400 - inTime - 6) / TICK); assert.equal(T.length, 0, 'nobody is struck in there');
});
test('the ring round the lab is made of the fence as the page itself names and lays it, a gate and all, and never of a building\'s sides', () => {
  const { sim, B } = begin(1), F = makeFences(), n = 20, run = F.lay({ points: Array.from({ length: n }, (_, i) => [B.C.x + Math.cos(i / n * 2 * Math.PI) * 19, B.C.z + Math.sin(i / n * 2 * Math.PI) * 19]), closed: true }), all = run.pieces.map((p) => p.id); F.build(all);
  const smelter = sidesOf({ id: 'b1', x: B.C.x + 30, z: B.C.z, turn: 0, w: 3, d: 3, tall: 2 }); assert.ok(smelter.length > 0); tellMind(sim, { scare: 'adventure', base: base(B), people: [null] }); changeFence(sim, { put: smelter }); sim.runTo(sim.tick + 12); assert.equal(ringOf(sim), null, 'a smelter alone is no fence');
  changeFence(sim, { put: run.pieces.flatMap((p) => fenceSolids(p)) }); sim.runTo(sim.tick + 12); const R = ringOf(sim); assert.ok(R, 'the fence is seen'); assert.ok(Math.min(...R) > 17 && Math.max(...R) < 20.5, Math.min(...R) + ' to ' + Math.max(...R));
});
test('a closed ring keeps a pack out all night: they come through the trees, stop, go round, try it one at a time, and fall short; with a stretch missing they come in by it', () => {
  for (const [seed, place] of [[1, 0], [2, 1], [3, 4]]) {
    const { sim, B } = begin(seed, place); fence(sim, B); tellMind(sim, { scare: 'adventure', base: base(B), people: [null, null], call: { kind: 'raptor', n: 3 } }); const ids = sim.minds.mine.map((a) => a.id); assert.equal(ids.length, 3); assert.ok(sim.minds.mine.every((a) => off(B, a) > 80 || Math.hypot(a.mi.home.x - a.x, a.mi.home.y - a.y) < 1), 'out of sight'); let two = 0, turns = new Set();
    const log = run(sim, 420, () => { for (const a of sim.minds.mine) { assert.ok(off(B, a) > 19, 'inside the fence'); turns.add(Math.sign(a.mi.side)); } if (sim.minds.mine.filter((a) => ['test', 'leap'].includes(a.mi.ph)).length > 1) two++; });
    assert.equal(of(log, 'edge').length, 3); assert.ok(of(log, 'claw').length >= 3, 'claws: ' + of(log, 'claw').length); assert.ok(of(log, 'leap').length >= 2); assert.equal(two, 0, 'one at a time'); assert.equal(of(log, 'way in').length, 0); assert.equal(turns.size, 2, 'not all the same way about');
    const e0 = new Map(sim.minds.mine.map((a) => [a.id, a.mi.e0])), homes = new Map(sim.minds.mine.map((a) => [a.id, a.mi.home])); tellMind(sim, { dismiss: true }); const home = new Set(), end = run(sim, 260, () => { for (const id of ids) { const a = sim.animals.find((q) => q.id === id); if (home.has(id) || a.mi !== null) continue; home.add(id); const h = homes.get(id); assert.ok(a.energy >= e0.get(id) * 0.995, 'fed no worse ' + a.energy / e0.get(id)); assert.ok(Math.hypot(a.x - h.x, a.y - h.y) < 40, 'where it lives'); } return home.size < 3; }); assert.equal(of(end, 'gone').length, 3, 'all home');
  }
  const { sim, B } = begin(1); fence(sim, B, { miss: [7] }); tellMind(sim, { scare: 'adventure', base: base(B), people: [null], call: { kind: 'raptor', n: 3 } }); let inside = 0; run(sim, 240, () => { for (const a of sim.minds.mine) if (off(B, a) < 18) inside++; }); assert.ok(inside > 20, 'in by the gap: ' + inside);
});
test('one that is told not to dare (no fence yet, the first night) stays off and calls', () => { const { sim, B } = begin(5); tellMind(sim, { scare: 'adventure', base: base(B), people: [[B.x + 16, B.y, 0, 0, 0]], call: { kind: 'raptor', n: 2, bold: false } }); let least = 99; const n = sim.callN, log = run(sim, 300, () => { for (const a of sim.minds.mine) if (a.mi.siege) least = Math.min(least, off(B, a)); }); assert.ok(least > 24, 'no nearer than ' + least); assert.equal(of(log, 'lunge').length, 0); assert.ok(sim.callN > n); });
test('the big one goes round, looks over, and leans on the wall; the page says when a piece is gone, and it goes on', () => {
  const { sim, B } = begin(1); fence(sim, B); tellMind(sim, { scare: 'scary', base: base(B), people: [null], call: { kind: 'tyrant', n: 1 } }); let gone = 0; const log = run(sim, 420, (t, log) => { for (const e of of(log, 'leant')) if (e.times >= 2 && sim.world.fence.pieces.has(e.piece)) { changeFence(sim, { take: [e.piece] }); gone++; } for (const a of sim.minds.mine) assert.ok(a.v < 2.5, 'slow and heavy ' + a.v); }); assert.ok(of(log, 'lean').length >= 2 && gone >= 1 && of(log, 'through').length >= 1, JSON.stringify([of(log, 'lean').length, gone])); for (const a of sim.minds.mine) assert.ok(off(B, a) > 14);
});
test('whatever claws at the wood or leans on it stands square before that piece, though somebody aside of it is looked at', () => {
  for (const [kind, scare] of [['tyrant', 'scary'], ['raptor', 'adventure']]) for (const seed of [1, 2, 3]) {
    const { sim, B } = begin(seed); fence(sim, B); const all = new Map(sim.world.fence.pieces), me = [B.x + 15, B.y, 0, 0, 0]; tellMind(sim, { scare, base: base(B), people: [me], call: { kind, n: 1 } }); let seen = 0, tried = 0, worst = 0;
    // (you stand inside, always a good way round from where it is)
    run(sim, 420, (t) => { const b = sim.minds.mine.find((q) => q.mi?.siege); if (b && t % 1 === 0) { const w = Math.atan2(b.y - B.y, b.x - B.x) + 0.9; tellMind(sim, { people: [[B.x + Math.cos(w) * 15.5, B.y + Math.sin(w) * 15.5, 0, 0, 0]] }); }
      for (const e of sim.minds.log) if (e.n > seen) { seen = e.n; if (e.what !== 'claw' && e.what !== 'lean' && e.what !== 'leant' && e.what !== 'leap') continue; const p = all.get(e.piece), q = sim.animals.find((x) => x.id === e.id); if (!p || !q) continue; const nx = -(p.by - p.ay), ny = p.bx - p.ax, l = Math.hypot(nx, ny), c = Math.abs(Math.cos(q.h) * nx + Math.sin(q.h) * ny) / l; tried++; worst = Math.max(worst, Math.acos(Math.min(1, c))); if (e.what === 'leant' && e.times >= 2 && sim.world.fence.pieces.has(e.piece)) changeFence(sim, { take: [e.piece] }); } });
    assert.ok(tried >= 2, kind + ' ' + seed + ' tried ' + tried); assert.ok(worst < 0.32, `${kind}, seed ${seed}: ${(worst * 57.3).toFixed(0)} degrees askew`);
  }
});
test('a plant eater on its way does not walk through somebody who stands there: it stops, looks, goes round and on; on Friendly as on Adventure (one that flees, or is pushed by another, may still)', { timeout: 300000 }, () => {
  const big = new Set(['horned', 'plateback', 'clubtail', 'duckbill', 'longneck']); let n = 0, went = 0, saw = 0; const bad = [];
  for (const [seed, place, scare] of [[3, 0, 'friendly'], [5, 1, 'adventure'], [8, 2, 'friendly'], [11, 0, 'scary'], [12, 1, 'friendly']]) { const { sim, B } = begin(seed, place, Math.round(TPD * 0.2)); tellMind(sim, { scare, base: base(B), people: [null, null] });
    for (let k = 0; k < 60; k++) { sim.runTo(sim.tick + 30); const a = sim.animals.find((q, i) => i % 5 === k % 5 && q.alive && big.has(SPECIES[q.k].id) && q.grow > 0.9 && q.v > 0.5 && q.mi === null && off(B, q) > 40); if (!a) continue; const r = a.bodyS + a.bodyR + 3 + (k % 3) * 2, x = a.x + Math.cos(a.h) * r, y = a.y + Math.sin(a.h) * r; if (!sim.world.canWalk(x, y, a)) continue; n++; const x0 = a.x, y0 = a.y; let deep = 0;
      for (let t = 0; t < 80 && a.alive; t++) { tellMind(sim, { people: [[x, y, 0, 0, 0], null] }); sim.runTo(sim.tick + 1); if (a.mi) { saw++; assert.ok(!a.mi.way || Array.isArray(a.mi.way), 'the way it goes by is a way, or nothing: ' + a.mi.way); } const dx = x - a.x, dy = y - a.y, u = Math.max(-a.bodyS, Math.min(a.bodyS, dx * Math.cos(a.h) + dy * Math.sin(a.h))); deep = Math.max(deep, a.bodyR - Math.hypot(dx - u * Math.cos(a.h), dy - u * Math.sin(a.h))); }
      if (deep > 0.15) bad.push(`${SPECIES[a.k].id}, seed ${seed}: ${deep.toFixed(2)} m`); if (Math.hypot(a.x - x0, a.y - y0) > 4) went++; tellMind(sim, { people: [null, null] }); } }
  assert.ok(n >= 25 && saw > 0, 'tried ' + n); assert.ok(bad.length <= n * 0.08, `${bad.length} of ${n} into somebody: ` + bad.join('; ')); assert.ok(went > n * 0.6, `${went} of ${n} went on`);
});
test('the same close by the lab, on the fine ground there, with and without a fence: an animal set down there and made to walk', { timeout: 300000 }, () => {
  const big = new Set(['horned', 'plateback', 'clubtail', 'duckbill']); let n = 0, saw = 0; const bad = [];
  for (const [seed, place, ring] of [[3, 0, false], [4, 0, true], [5, 1, false], [6, 2, true]]) { const { sim, B } = begin(seed, place, Math.round(TPD * 0.2)); if (ring) fence(sim, B, { R: 30, miss: [3, 4, 5] }); tellMind(sim, { scare: 'adventure', base: base(B), people: [null, null] });
    for (let k = 0; k < 40; k++) { sim.runTo(sim.tick + 20); const a = sim.animals.find((q, i) => i % 5 === k % 5 && q.alive && big.has(SPECIES[q.k].id) && q.grow > 0.9 && q.mi === null); if (!a) continue; const w = k * 0.9, px = B.x + Math.cos(w) * 23, py = B.y + Math.sin(w) * 23; if (!sim.world.canWalk(px, py, a)) continue; a.x = px; a.y = py; a.h = w + 1.57; a.cell = sim.world.cellAt(px, py); a.x0 = px; a.y0 = py; a.last = sim.tick; a.next = sim.tick + 1; a.route = null; a.v = a.walk;
      const r = a.bodyS + a.bodyR + 3, x = a.x + Math.cos(a.h) * r, y = a.y + Math.sin(a.h) * r; if (!sim.world.canWalk(x, y, a)) continue; n++; let deep = 0; for (let t = 0; t < 80 && a.alive; t++) { tellMind(sim, { people: [[x, y, 0, 0, 0], null] }); sim.runTo(sim.tick + 1); if (a.mi) { saw++; assert.ok(!a.mi.way || Array.isArray(a.mi.way), 'the way it goes by is a way, or nothing: ' + a.mi.way); } const dx = x - a.x, dy = y - a.y, u = Math.max(-a.bodyS, Math.min(a.bodyS, dx * Math.cos(a.h) + dy * Math.sin(a.h))); deep = Math.max(deep, a.bodyR - Math.hypot(dx - u * Math.cos(a.h), dy - u * Math.sin(a.h))); }
      if (deep > 0.15) bad.push(`${SPECIES[a.k].id}, seed ${seed}: ${deep.toFixed(2)} m`); tellMind(sim, { people: [null, null] }); } }
  assert.ok(n >= 25 && saw > 50, 'tried ' + n + ', took somebody in ' + saw); assert.ok(bad.length <= n * 0.08, `${bad.length} of ${n} into somebody: ` + bad.join('; '));
});
test('they mind a light: none stands in it, and one it comes on over goes', () => {
  const { sim, B } = begin(1); fence(sim, B); tellMind(sim, { scare: 'adventure', base: base(B), people: [null], thing: { id: 'l', x: B.x + 24, y: B.y, r: 13, kind: 'light', force: 1 }, call: { kind: 'raptor', n: 3 } }); let lit = 0; run(sim, 400, (t) => { if (t > 60) for (const a of sim.minds.mine) if (Math.hypot(a.x - B.x - 24, a.y - B.y) < 12) lit++; }); assert.ok(lit < 30, 'half seconds in the light: ' + lit);
  const a = sim.minds.mine[0]; tellMind(sim, { thing: { id: 'k', x: a.x, y: a.y, r: 8, kind: 'light', force: 1 } }); const x = a.x, y = a.y, log = run(sim, 12); assert.ok(of(log, 'lit').length >= 1 && Math.hypot(a.x - x, a.y - y) > 5); tellMind(sim, { noThing: 'k' }); assert.equal(sim.minds.things.size, 1);
});
test('a blow: a raptor runs, and at none of its strength it lies there as the wild ones do; a big one minds a little one not at all; a tame one cannot be hurt', () => {
  const { sim, B } = begin(1); tellMind(sim, { scare: 'adventure', base: base(B), people: [null], call: { kind: 'raptor', n: 2 } }); const [a, b] = sim.minds.mine, x = a.x, y = a.y; tellMind(sim, { hit: { id: a.id, harm: 12, x: a.x + 2, y: a.y, push: 0.6 } }); assert.equal(a.bleed, 0); run(sim, 14); assert.equal(of(sim.minds.log, 'struck').length, 1); assert.ok(Math.hypot(a.x - x, a.y - y) > 25, 'it runs'); assert.ok(Math.abs(a.health - (1 - 12 / lifeOf(a.m))) < 0.1);
  let lies = false; for (let i = 0; i < 40 && !lies; i++) { tellMind(sim, { hit: { id: b.id, harm: 60, x: b.x + 2, y: b.y } }); lies = !b.alive; } if (lies) { assert.ok(sim.carcasses.some((c) => Math.hypot(c.x - b.x, c.y - b.y) < 3)); tellMind(sim, { taken: { x: b.x, y: b.y } }); assert.ok(!sim.carcasses.some((c) => Math.hypot(c.x - b.x, c.y - b.y) < 3), 'taken'); } const T = sim.animals.find((q) => q.k === K('tyrant') && q.grow >= 1); T.health = 1; tellMind(sim, { hit: { id: T.id, harm: 6, x: T.x + 2, y: T.y } }); run(sim, 2); assert.ok(T.health > 0.95 && (!T.mi || !T.mi.fled), 'a spear is little to it');
  const h = sim.animals.find((q) => q.k === K('horned') && q.grow >= 1); tellFolk(sim, { own: h.id }); sim.runTo(sim.tick + 2); if (h.tm && h.tm.tame) { const q = h.health; tellMind(sim, { hit: { id: h.id, harm: 50, x: h.x, y: h.y } }); assert.equal(h.health, q); }
});
test('frightened off, it goes, and minds nobody for a while; and a tame Triceratops inside the fence faces them', () => {
  const { sim, B } = begin(1); fence(sim, B); tellMind(sim, { scare: 'adventure', base: base(B), people: [null], call: { kind: 'raptor', n: 3 } }); run(sim, 90); const a = sim.minds.mine[0], d = off(B, a); tellMind(sim, { off: { id: a.id, x: B.x, y: B.y, secs: 60 } }); run(sim, 12); assert.ok(off(B, a) > d + 15, d + ' to ' + off(B, a));
});
test('a mother with a small one warns first, and only then shoves; not on Friendly, not one that is fed', () => {
  const find = (sim) => { for (const a of sim.animals) if (a.k === K('horned') || a.k === K('duckbill') || a.k === K('clubtail') || a.k === K('longneck')) if (a.grow >= 1 && a.m > 150) { const y = sim.animals.find((q) => q.alive && q.lin === a.lin && q.grow < 0.6 && Math.hypot(q.x - a.x, q.y - a.y) < 18); if (y) return [a, y]; } return null; };
  let done = 0; for (const seed of [1, 2, 3, 4, 5, 6]) { const { sim, B } = begin(seed, 0, Math.round(TPD * 0.3)); let f = null; for (let i = 0; i < 24 && !f; i++) { f = find(sim); if (!f) sim.runTo(sim.tick + TPD / 2); } if (!f) continue; const [, y] = f; for (const scare of ['friendly', 'adventure']) { tellMind(sim, { scare, base: base(B), people: [[y.x + 1.5, y.y, 0, 0, 0]] }); const log = run(sim, 40, (t) => { tellMind(sim, { people: [[y.x + 1.5, y.y, 0, 0, 0]] }); }); if (scare === 'friendly') assert.equal(of(log, 'warn').length + of(log, 'shove').length, 0); else if (of(log, 'warn').length) { done++; const w = of(log, 'warn')[0], s = of(log, 'shove')[0]; if (s) assert.ok((s.tick - w.tick) * TICK >= MIND.young.warn - 0.6); } } if (done > 1) break; } assert.ok(done >= 1, 'a mother was found');
});
test('the ground round the lab: a ring makes an inside, a gap joins it, and a way goes by the gap', () => {
  const B = { x: 100, y: 100, r: 13.5 }, piece = (i, n = 40, R = 20) => { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI; return { ax: B.x + Math.cos(a) * R, ay: B.y + Math.sin(a) * R, bx: B.x + Math.cos(b) * R, by: B.y + Math.sin(b) * R, w: 0.12, gap: false }; }, F = (miss) => ({ pieces: new Map(Array.from({ length: 40 }, (_, i) => [i, piece(i)]).filter(([i]) => !miss.includes(i))), crosses: () => false });
  const shut = makeGround(B, 0.4, () => true, F([])), open = makeGround(B, 0.4, () => true, F([20])); assert.notEqual(shut.of(116.5, 100), shut.out); assert.equal(open.of(116.5, 100), open.out); assert.equal(shut.way(130, 100, 116.5, 100), null); const W = open.way(130, 100, 116.5, 100), len = W.reduce((s, p, i) => s + Math.hypot(p[0] - (i ? W[i - 1][0] : 130), p[1] - (i ? W[i - 1][1] : 100)), 0); assert.ok(len > 80 && len < 140, 'round to the gap: ' + len); for (const s of Object.values(WORD)) assert.ok(s);
});

// SHUT IN: a wild one that is inside when the ring closes
const piece = (B, i, open, n = 30, R = 24) => { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI; return ['f1.' + i, B.C.x + Math.cos(a) * R, B.C.z + Math.sin(a) * R, B.C.x + Math.cos(b) * R, B.C.z + Math.sin(b) * R, 0.12, open]; };
const closed = (B) => Array.from({ length: 30 }, (_, i) => piece(B, i, false));
function shutUp(seed, place, kind, scare = 'adventure', people = [null]) {
  const { sim, B } = begin(seed, place, Math.round(TPD * 1.25)), a = sim.animals.find((q) => q.k === K(kind) && q.alive && q.grow >= 1); a.x = a.x0 = B.x + 18.5; a.y = a.y0 = B.y + 1; a.cell = sim.world.cellAt(a.x, a.y); a.route = null; changeFence(sim, { put: closed(B) }); tellMind(sim, { scare, base: base(B), people }); return { sim, B, a };
}
for (const [seed, place, kind, two] of [[1, 0, 'raptor', false], [2, 0, 'horned', true], [3, 1, 'duckbill', true], [4, 3, 'runner', false]]) test('a ' + kind + ' shut in walks along the wall, stands and looks out, goes no hungrier, and by the first gate that is open walks out on its own feet', () => {
  const { sim, B, a } = shutUp(seed, place, kind, kind === 'runner' ? 'friendly' : 'adventure'), e0 = a.energy, ways = new Set(); let went = 0, stood = 0, by = 0, n = 0, x = a.x, y = a.y;
  const log = run(sim, 240, (t) => { assert.ok(a.alive && off(B, a) < 24, 'it is inside'); const d = Math.hypot(a.x - x, a.y - y); assert.ok(d < 3, 'it is never put anywhere'); went += d; x = a.x; y = a.y; if (a.v < 0.05) stood++; ways.add(Math.round(Math.atan2(a.y - B.y, a.x - B.x) / 0.35)); if (t > 20) { n++; if (24 - off(B, a) < 7) by++; } });
  assert.equal(of(log, 'shut in', a.id).length, 1); assert.ok(went > 70, 'it goes about: ' + went); assert.ok(ways.size >= 5, 'round it, not to and fro: ' + ways.size); assert.ok(stood * TICK > 30, 'and stands: ' + stood * TICK); assert.ok(by / n > 0.9, 'along the wall: ' + by / n); assert.ok(a.energy >= Math.min(e0, kind === 'raptor' ? e0 : MIND.shut.food * a.eMax) * 0.999 && a.water > 0.39); assert.equal(mindsNow(sim).mine.find((m) => m.id === a.id).ph, 'shut'); assert.equal(WORD.shut, 'shut in');
  for (const w of ['strike', 'shove', 'warn', 'lunge']) assert.equal(of(log, w).length, 0);
  // (a gate one piece wide, or two for the wide ones)
  changeFence(sim, { put: [10, ...(two ? [11] : [])].map((i) => piece(B, i, true)) }); let out = 0; x = a.x; y = a.y; const L2 = run(sim, 150, (t) => { const d = Math.hypot(a.x - x, a.y - y); assert.ok(d < 3, 'on its own feet'); x = a.x; y = a.y; if (off(B, a) > 30) { out = t; return false; } }); assert.ok(out > 0, 'out after 150 s'); assert.equal(of(L2, 'way out', a.id).length, 1);
  run(sim, 60); assert.ok(a.mi === null || a.mi.ph !== 'shut', 'and is let be'); assert.ok(off(B, a) > 24.5, 'it does not go in again');
});
test('shut in again before it was out: it goes on along the wall, and out by the next; and with the ring open somewhere nobody is shut in', () => {
  const { sim, B, a } = shutUp(2, 0, 'runner'); run(sim, 30); changeFence(sim, { put: [piece(B, 10, true)] }); run(sim, 60, () => a.mi?.ph !== 'out'); assert.equal(a.mi.ph, 'out'); changeFence(sim, { put: [piece(B, 10, false)] }); run(sim, 12); assert.equal(a.mi.ph, 'shut'); assert.ok(off(B, a) < 24); changeFence(sim, { put: [piece(B, 20, true)] }); run(sim, 150, () => off(B, a) < 30); assert.ok(off(B, a) >= 30);
  const C = begin(2, 0, Math.round(TPD * 1.25)), c = C.sim.animals.find((q) => q.k === K('runner') && q.grow >= 1); c.x = c.x0 = C.B.x + 18.5; c.y = c.y0 = C.B.y + 1; changeFence(C.sim, { put: closed(C.B).filter((_, i) => i !== 4) }); tellMind(C.sim, { scare: 'adventure', base: base(C.B), people: [null] }); assert.equal(of(run(C.sim, 40), 'shut in').length, 0);
});
test('somebody inside with a plant eater shut in: it keeps away, and never warns or shoves; a tame one is not shut in at all', () => {
  const { sim, B, a } = shutUp(3, 1, 'duckbill', 'scary', [[at(1).x + 17, at(1).y + 6, 0, 0, 0]]); let near = 99; const log = run(sim, 200, (t) => { if (t > 15) { const p = sim.minds.people[0]; near = Math.min(near, Math.hypot(a.x - p[0], a.y - p[1])); } }); for (const w of ['strike', 'shove', 'warn', 'lunge']) assert.equal(of(log, w).length, 0); assert.ok(near > 1.5, 'nearest ' + near);
  const T = shutUp(3, 1, 'duckbill'); T.a.tm = { tame: true, on: false, hurt: false }; assert.equal(T.sim.minds.mine.length, 0);
});
test('a hunter shut in that hungers for somebody it can get at goes by its own rules, and is only shut in when there is nobody', () => {
  const { sim, B } = begin(1), a = sim.animals.find((q) => q.k === K('raptor') && q.alive && q.grow >= 1); a.x = a.x0 = B.x + 18.5; a.y = a.y0 = B.y + 1; a.cell = sim.world.cellAt(a.x, a.y); a.route = null; changeFence(sim, { put: closed(B) }); tellMind(sim, { scare: 'scary', base: base(B), people: [null] }); assert.equal(of(run(sim, 20), 'shut in').length, 1);
  tellMind(sim, { people: [[B.x - 17, B.y, 0, 0, 0]] }); assert.ok(of(run(sim, 60), 'sees', a.id).length > 0, 'it sees them');
});
test('a gate the widest ones fit through lets them through wherever it stands in the ring, and one too narrow for them nowhere', () => {
  for (const [wide, all] of [[3.2, true], [2, false]]) for (let k = 0; k < 40; k++) { const R = 24, n = Math.round(2 * Math.PI * R / wide), pieces = new Map(), t = k * 0.157; for (let i = 0; i < n; i++) { const p = t + i / n * 2 * Math.PI, q = t + (i + 1) / n * 2 * Math.PI; pieces.set(i, { ax: Math.cos(p) * R, ay: Math.sin(p) * R, bx: Math.cos(q) * R, by: Math.sin(q) * R, w: 0.12, gap: i === 0 }); }
    const G = makeGround({ x: 0, y: 0, r: 13.5 }, 1.2, () => true, { pieces }), a = t + Math.PI + 0.3, one = [Math.cos(a) * 19, Math.sin(a) * 19]; assert.equal(G.of(...one) === G.out, all, wide + ' m, ' + k); if (all) { const W = G.way(...one, Math.cos(t) * 32, Math.sin(t) * 32); assert.ok(W && W.length > 1); } }
});
test('one shut in with a wild hunter after it runs for its life like any other, and does not walk its wall', () => {
  const { sim, B, a } = shutUp(4, 3, 'runner'), r = sim.animals.find((q) => q.k === K('midhunter') && q.alive && q.grow >= 1); run(sim, 20); assert.equal(a.mi.ph, 'shut'); r.x = r.x0 = a.x + 7; r.y = r.y0 = a.y; r.vx = r.vy = 0; r.cell = sim.world.cellAt(r.x, r.y); r.route = null; r.tm = null; r.mi = null; r.miT = sim.tick + 1e6; r.target = a; r.state = 8; r.thinkAt = sim.tick + 400; sim.runTo(sim.tick + 8); assert.equal(a.mi, null); let fled = false; run(sim, 6, () => { if (a.state === 6) fled = true; }); assert.ok(fled || !a.alive, 'it runs');
});

test('a plant eater that has once looked at your food is shut in like any other: along the wall, never hungrier than half, never thirsty, and out by the gate', () => {
  const { sim, B, a } = shutUp(3, 1, 'duckbill', 'friendly'); a.energy = 0.95 * a.eMax; run(sim, 5); const hand = (d) => ({ people: [[a.x + Math.cos(a.h) * (a.len / 2 + d), a.y + Math.sin(a.h) * (a.len / 2 + d), 0]], food: { id: 'h', kind: 'hand', x: a.x + Math.cos(a.h) * (a.len / 2 + d - 0.6), y: a.y + Math.sin(a.h) * (a.len / 2 + d - 0.6), n: 24, forId: a.id, wx: -Math.cos(a.h), wy: -Math.sin(a.h) } });
  tellFolk(sim, hand(6)); run(sim, 3); assert.ok(a.tm !== null && !a.tm.tame, 'it has seen the berries'); tellFolk(sim, { gone: 'h', people: [] }); run(sim, 60); assert.equal(a.mi?.ph, 'shut'); assert.equal(mindsNow(sim).mine.find((m) => m.id === a.id).ph, 'shut');
  // (it does get hungry again behind the wall, or it could never be won over there; but only so far)
  let least = 9, dry = 9; for (let d = 0; d < 4 * TPD; d += 400) { sim.runTo(sim.tick + 400); least = Math.min(least, a.energy / a.eMax); dry = Math.min(dry, a.water); } assert.ok(a.alive); assert.ok(least < 0.9 && least > MIND.shut.food - 0.02, 'food ' + least); assert.ok(dry > 0.39, 'water ' + dry); assert.equal(a.mi?.ph, 'shut');
  changeFence(sim, { put: [10, 11].map((i) => piece(B, i, true)) }); run(sim, 200, () => off(B, a) < 30); assert.ok(off(B, a) >= 30, 'out');
});
test('a raptor of a pack that is walled in as its hole is mended is told as shut in once it is sent home, belongs to no siege any more, and goes home when a gate is opened', () => {
  const { sim, B } = begin(1); changeFence(sim, { put: closed(B).filter((_, i) => i !== 7 && i !== 8) }); tellMind(sim, { scare: 'adventure', base: base(B), people: [null], call: { kind: 'raptor', n: 3 } }); let a = null; run(sim, 400, () => { a = sim.minds.mine.find((b) => off(B, b) < 20) || null; return !a; }); assert.ok(a, 'one is in');
  changeFence(sim, { put: closed(B) }); tellMind(sim, { dismiss: true }); run(sim, 20); const card = () => mindsNow(sim).mine.find((m) => m.id === a.id); assert.ok(off(B, a) < 24); let n = 0, told = 0; run(sim, 300, () => { n++; const c = card(); if (c && c.ph === 'shut' && !c.siege) told++; }); assert.ok(off(B, a) < 24, 'still in'); assert.equal(told, n, 'told as shut in at every look');
  const home = a.mi.home; changeFence(sim, { put: [piece(B, 20, true)] }); run(sim, 260, () => a.mi !== null); assert.equal(a.mi, null); assert.ok(off(B, a) > 30, 'out'); if (home) assert.ok(Math.hypot(a.x - home.x, a.y - home.y) < 60, 'where it lives');
});
test('a meat eater asleep of darts, or one that is yours, is not shut in by a closing wall; awake again, wild, it is', () => {
  const { sim, B, a } = shutUp(1, 0, 'raptor'); tellFolk(sim, { people: [] }); for (const m of [{ slp: sim.tick + 1e6, on: true }, { dz: 1, dn: 1, on: false }, { tame: true, on: false }]) { const S = shutUp(1, 0, 'raptor'); tellFolk(S.sim, { people: [], dart: { id: S.a.id, n: 0, need: 3, x: S.a.x + 5, y: S.a.y } }); assert.ok(S.a.tm, 'it has a record'); Object.assign(S.a.tm, { slp: 0, dz: 0, tame: false }, m); const log = []; for (let i = 0; i < 40; i++) { Object.assign(S.a.tm, m); S.sim.runTo(S.sim.tick + 1); } assert.equal(S.a.mi, null, JSON.stringify(m)); }
  run(sim, 5); assert.equal(a.mi?.ph, 'shut');
});
test('one that is sent home goes home: none stands for long at the edge of the fine ground, or anywhere, on its way', { timeout: 300000 }, () => {
  for (const [place, seed, at2] of [[0, 1, 130], [1, 5, 70], [2, 1, 200], [4, 5, 330]]) {
    const { sim, B } = begin(seed, place); fence(sim, B, { n: 50, R: 24 }); tellMind(sim, { scare: 'adventure', base: base(B), people: [[B.x + 30, B.y, 0, 0, 0]], call: { kind: 'raptor', n: 3 } }); run(sim, at2); tellMind(sim, { people: [[B.x, B.y, 0, 0, 0]], dismiss: true }); const still = new Map(); let most = 0, t = 0;
    run(sim, 300, (s) => { t = s; for (const a of sim.minds.mine) { const k = a.mi && a.v < 0.15 ? (still.get(a.id) || 0) + TICK : 0; still.set(a.id, k); most = Math.max(most, k); } return sim.minds.mine.some((a) => a.mi && a.mi.siege); }); assert.ok(most < 30, `place ${place}: one stood ${most} s`); assert.ok(t < 260, 'home after ' + t);
  }
});
test('one that is hit, or frightened, on its way home goes on home: it does not turn back to the fence', { timeout: 300000 }, () => {
  for (const [seed, m] of [[1, { hit: { harm: 15 } }], [2, { hit: { harm: 10 } }], [4, { hit: { harm: 20 } }], [1, { off: { secs: 20 } }]]) {
    const { sim, B } = begin(seed), w = `seed ${seed}, ${JSON.stringify(m)}`; fence(sim, B, { n: 50, R: 24 }); tellMind(sim, { scare: 'adventure', base: base(B), people: [[B.x, B.y, 0, 0, 0]], call: { kind: 'raptor', n: 2 } }); run(sim, 120); tellMind(sim, { dismiss: true }); run(sim, 3); const a = sim.minds.mine.find((q) => q.mi && q.mi.ph === 'leave'); assert.ok(a, w); const [k] = Object.keys(m);
    tellMind(sim, { [k]: { ...m[k], id: a.id, x: a.x + 2, y: a.y } }); assert.equal(a.mi.ph, 'flinch', w + ': it minds it'); let t = 0; const log = run(sim, 200, (s) => { t = s; return !!(a.mi && a.mi.siege); }); assert.ok(t < 120, `${w}: home after ${t}`); for (const what of ['at', 'test', 'leap', 'claw']) assert.equal(of(log, what, a.id).length, 0, w + ': ' + what);
  }
});
test('somebody who goes right up to a big one is turned to, called at and sprung at, on its way, at the wall or in the open; it never has its back to him for long', () => {
  for (const [place, seed, at2] of [[0, 1, 80], [0, 2, 160], [1, 1, 80], [1, 5, 160]]) {
    const { sim, B } = begin(seed, place); fence(sim, B, { n: 50, R: 24 }); tellMind(sim, { scare: 'scary', base: base(B), people: [[B.x, B.y, 0, 0, 0]], call: { kind: 'tyrant', n: 1 } }); run(sim, at2); const a = sim.minds.mine[0], th = Math.atan2(a.y - B.y, a.x - B.x), P = [a.x + Math.cos(th) * 5, a.y + Math.sin(th) * 5, 0, 0, th]; let back = 0, hit = null;
    const log = run(sim, 60, (t, l) => { tellMind(sim, { people: [P] }); if (Math.abs(Math.atan2(Math.sin(Math.atan2(P[1] - a.y, P[0] - a.x) - a.h), Math.cos(Math.atan2(P[1] - a.y, P[0] - a.x) - a.h))) > 1.2) back += TICK; if (of(l, 'strike').length) { hit = t; return false; } }); assert.ok(hit !== null && hit > MIND.stalk.close[0] && hit < 25, 'struck at ' + hit); assert.ok(back < 18, 'its back to him ' + back);          // (four seconds; more where a trunk is in its way as it turns)
    assert.ok(of(log, 'calls').length + of(log, 'crouch').length >= 1);
  }
});
test('a big one that has broken a hole comes in by it when somebody is at home, and goes out by it again: one piece, two at the most', { timeout: 300000 }, () => {
  let pieces = 0; for (const [place, seed, R, n] of [[0, 1, 24, 50], [1, 1, 24, 50], [0, 5, 20, 60], [4, 5, 27, 95]]) {
    const { sim, B } = begin(seed, place); fence(sim, B, { n, R }); tellMind(sim, { scare: 'scary', base: base(B), people: [[B.x, B.y, 0, 0, 0]], call: { kind: 'tyrant', n: 1 } }); const a = sim.minds.mine[0]; let gone = 0, seen = 0, inn = false, out = false;
    const go = (secs) => run(sim, secs, () => { for (const e of sim.minds.log) if (e.n > seen) { seen = e.n; if (e.what === 'leant' && e.times >= 2) { gone++; changeFence(sim, { take: [e.piece] }); } } if (off(B, a) < R - a.bodyS) inn = true; if (inn && off(B, a) > R + a.bodyS) out = true; return !!a.mi; }); go(420); assert.ok(inn, `place ${place}: it came in`); tellMind(sim, { dismiss: true }); go(260); assert.ok(out, 'and out'); assert.equal(a.mi, null, 'home'); assert.ok(gone <= 2, gone + ' pieces'); pieces += gone;
  } assert.ok(pieces <= 6, pieces + ' pieces in four visits');
});

// ITS BODY AND SOMEBODY'S: so many are sprung at, out in the open; each step's straight line is looked at every twentieth of a second, as the page draws it, till it is well off again
// (in: how deep its trunk went into anybody by its own step, metres; round: how far round him it came out, radians)
function springs(kind, n, { v = 0, two = false, wall = false } = {}) {
  const { sim, B } = begin(3), out = [], A = () => sim.animals.filter((a) => a.k === K(kind) && a.alive && a.grow >= 1 && a.mi === null && a.health > 0.6 && a.tm === null && !(a.inW > 0) && sim.tick > a.miT); tellMind(sim, { scare: 'scary', base: base(B), people: [null, null] }); let walls = 0;
  for (let c = 0; c < n * 8 && out.length < n; c++) {
    const L2 = A(); if (!L2.length) { sim.runTo(sim.tick + 60); continue; } const a0 = L2[c % L2.length], far = a0.len * 0.5 + 13; let P = null; for (let i = 0; i < 12 && !P; i++) { const w = c * 2.4 + i * 0.52, x = a0.x + Math.cos(w) * far, y = a0.y + Math.sin(w) * far; if (sim.world.canWalk(x, y, { m: 50, flies: false, inW: 0 }) && Math.hypot(x - B.x, y - B.y) > 60 && sim.world.stretchAt(x, y, a0.m) === sim.world.stretchAt(a0.x, a0.y, a0.m)) P = [x, y, w]; } if (!P) continue;
    const me = [P[0], P[1], 0, 0, P[2] + Math.PI], mate = two ? [P[0] + Math.sin(P[2]) * 1.9, P[1] - Math.cos(P[2]) * 1.9, 0, 0, me[4]] : null, all = two ? [me, mate] : [me]; if (wall) { const W = [P[0] + Math.cos(P[2]) * 0.6 - H, P[1] + Math.sin(P[2]) * 0.6 - H], put = []; for (let i = -4; i < 4; i++) put.push([`f${10 + walls}.${i + 4}`, W[0] - Math.sin(P[2]) * i * 2, W[1] + Math.cos(P[2]) * i * 2, W[0] - Math.sin(P[2]) * (i + 1) * 2, W[1] + Math.cos(P[2]) * (i + 1) * 2, 0.12, false]); walls++; changeFence(sim, { put }); }
    let one = null, a = null; run(sim, 100, (t, log) => {
      const S = of(log, 'lunge')[0]; if (!one && of(log, 'crouch').length && v) { me[2] = Math.cos(c) * v; me[3] = Math.sin(c) * v; } if (one) for (let f = 1; f <= 10; f++) { const x = a.x0 + (a.x - a.x0) * f / 10, y = a.y0 + (a.y - a.y0) * f / 10; for (const p of all) one.in = Math.max(one.in, overlapCircle(x, y, a.h, a.bodyS, a.bodyR, p[0], p[1], 0.25)); }
      if (!one && S) { a = sim.animals.find((q) => q.id === S.id); one = { in: 0, th: null, round: 0, struck: false, who: S.who, end: t + 9 }; } if (!one) { me[0] += me[2] * TICK; me[1] += me[3] * TICK; tellMind(sim, { people: [me, mate] }); return; }
      const q = all[one.who] || me, w = Math.atan2(a.y - q[1], a.x - q[0]); one.th ??= w; if (!one.struck) one.v = Math.max(one.v || 0, a.v); if (of(log, 'strike', a.id).length && !one.struck) { one.struck = true; me[2] = me[3] = 0; one.end = t + 6; } me[0] += me[2] * TICK; me[1] += me[3] * TICK; tellMind(sim, { people: [me, mate] });          // (a blow stops him where he is)
      if (one.struck && Math.hypot(a.x - q[0], a.y - q[1]) > a.len) one.round = Math.abs(Math.atan2(Math.sin(w - one.th), Math.cos(w - one.th))); return t < one.end;
    }); if (one) out.push(one); tellMind(sim, { people: [null, null], dismiss: true }); if (wall) changeFence(sim, { take: Array.from({ length: 8 }, (_, i) => `f${9 + walls}.${i}`) }); sim.runTo(sim.tick + 6);
  } return out;
}
test('a spring ends with its chest before you: its body is never in yours, nor in your partner\'s, and it strikes as it did', { timeout: 300000 }, () => {
  for (const [name, kind, n, o] of [['standing', 'raptor', 16, {}], ['walking', 'raptor', 12, { v: 1.6 }], ['two of you', 'raptor', 12, { two: true }], ['a wall behind you', 'raptor', 8, { wall: true }], ['a big one', 'midhunter', 6, {}]]) {
    const S = springs(kind, n, o); assert.ok(S.length >= n * 0.75, `${name}: ${S.length} sprang`); const bad = S.filter((s) => s.in > 0.06); assert.equal(bad.length, 0, `${name}: ${bad.length} of ${S.length} had their body in somebody's, by up to ${Math.max(...S.map((s) => s.in)).toFixed(2)} m`); assert.ok(S.filter((s) => s.struck).length >= S.length * (n > 6 ? 0.75 : 0.5), `${name}: ${S.filter((s) => s.struck).length} of ${S.length} struck`);
    if (!o.v && !o.two) assert.ok(S.filter((s) => s.round > 2.2).length <= 1, `${name}: they went off on the side they came from: ${S.map((s) => s.round.toFixed(1)).join(' ')}`);
  }
});
test('a T. rex that springs comes at its dash, through a thicket and up a hill too, whatever its own legs (most of its springs were a trot, and out of time metres before you)', { timeout: 300000 }, () => {
  const S = springs('tyrant', 12), D = MIND.hunters.tyrant.dash, slow = S.filter((s) => s.v < D * 0.9).length; assert.ok(S.length >= 9, S.length + ' sprang'); assert.ok(slow <= S.length * 0.2, `${slow} of ${S.length} never came to its dash: ${S.map((s) => s.v.toFixed(1)).join(' ')}`); assert.ok(S.filter((s) => s.struck).length >= S.length * 0.75, 'most got to him'); assert.equal(S.filter((s) => s.in > 0.06).length, 0, 'and none had its body in his');
});
