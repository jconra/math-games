// A SHIP'S AIRLOCK, ONE DOOR SHUT AT ALL TIMES (src/airlock.js; the game's maker, 2026-11-30: "I think the airlock should
// keep one door closed at all times, but it can open and close them quickly"), tried by numbers: the Medic's airlock as
// its blueprint has it, and its two doors moved as the kit moves a door (kit/layout.js updateDoors: opening at its
// speed, shutting at 0.8 of it): the outer one the crew door's airstair (kit/ships/medic-built.js CREWDOOR.speed), the
// inner one a cabin door (kit/shipparts/cabin/door.js: 1.6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AIRLOCK, airlockPlan, airlockCount, lockHalf, makeAirlock, lockTurn, lockRuns } from '../src/airlock.js';

const BP = JSON.parse(readFileSync(new URL('../kit/ships/medic-open-bench.blueprint.json', import.meta.url), 'utf8'));
const KIT = readFileSync(new URL('../kit/ships/medic-built.js', import.meta.url), 'utf8');
const OUTER = +KIT.match(/export const CREWDOOR = \{[^}]*speed: ([\d.]+)/)[1], INNER = 1.6;
const move = (t, goal, speed, dt) => (t < goal ? Math.min(goal, t + dt * speed) : Math.max(goal, t - dt * speed * 0.8));
// (a little world of doors: step the rule, then the doors, as the game does each frame)
function lock() {
  const A = makeAirlock(), D = { o: 0, i: 0, both: 0 };
  D.step = (dt, s) => { const g = A.step(dt, { outerT: D.o, innerT: D.i, lockOuter: 0, lockInner: 0, out: 0, in: 0, busyOuter: false, busyInner: false, outerLocked: false, ...s }); D.o = move(D.o, g.outer, OUTER, dt); D.i = move(D.i, g.inner, INNER, dt); if (D.o > 0 && D.i > 0) D.both++; return g; };
  return D;
}
// (a small random number, the same every run)
const rng = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

test('the Medic\'s airlock in its blueprint: its room, its door out and its door in', () => {
  const A = airlockPlan(BP, 'airlock');
  assert.deepEqual(A.rect, [1.0, 2.5, 2.5, 4.0]);
  assert.deepEqual(A.outer, [2.5, 3.35], 'its door to the outside: the crew door (port)');
  assert.deepEqual(A.inner, [1.0, 3.25], 'its door into the cabin');
  assert.deepEqual(A.normal, [1, 0], 'out through it: to port');
  assert.equal(airlockPlan(BP, 'nowhere'), null);
  // (quick: the airstair a few seconds down, not the ramps' five; a cabin door's own speed)
  assert.ok(OUTER >= 0.35 && 1 / OUTER <= 3, 'the crew door down in ' + (1 / OUTER).toFixed(1) + ' s');
});

test('where in it: the half nearer each door, its doorway out to the stair, and nowhere else', () => {
  const A = airlockPlan(BP, 'airlock');
  assert.equal(lockHalf(A, 2.3, 3.3), 'outer');
  assert.equal(lockHalf(A, 1.2, 3.3), 'inner');
  assert.equal(lockHalf(A, 2.8, 3.35), 'outer', 'in its doorway, at the outer door');
  assert.equal(lockHalf(A, 2.8, 2.6), null, 'past its wall beside the doorway: outside it');
  assert.equal(lockHalf(A, 3.1, 3.35), null, 'out on the stair');
  assert.equal(lockHalf(A, 0.8, 3.3), null, 'in the cabin past the inner door');
  assert.equal(lockHalf(A, 2.0, 3.3, -1.7), null, 'under it, on the ground');
});

test('walked through: in from the stair, the outer door shuts behind and the inner opens; out the same the other way', () => {
  const D = lock(), dt = 1 / 60;
  // (someone outside comes near: the outer door comes down; nobody aboard wants the inner)
  for (let k = 0; k < 60 * 4; k++) D.step(dt, { out: 1 });
  assert.equal(D.o, 1); assert.equal(D.i, 0);
  // (up the stair, into the airlock's outer half: still open; on into its inner half: it shuts, then the inner opens)
  for (let k = 0; k < 60; k++) D.step(dt, { lockOuter: 1, busyOuter: k < 30 });
  assert.equal(D.o, 1);
  let tShut = null, tIn = null;
  for (let k = 0; k < 60 * 8; k++) { D.step(dt, { lockInner: 1 }); if (tShut === null && D.o === 0) tShut = k * dt; if (tIn === null && D.i >= 1) tIn = k * dt; }
  assert.ok(tShut !== null && tIn !== null && tIn > tShut, 'shut, then the inner open');
  assert.ok(tIn < 4.5, 'quick: the inner open ' + tIn.toFixed(2) + ' s after she crossed its middle');
  // (and out: from the cabin to the inner door, into the airlock's outer half: the inner shuts, the outer comes down)
  for (let k = 0; k < 60 * 2; k++) D.step(dt, { in: 1 });
  assert.equal(D.i, 1);
  for (let k = 0; k < 60 * 6; k++) D.step(dt, { lockOuter: 1 });
  assert.equal(D.i, 0); assert.equal(D.o, 1);
  assert.equal(D.both, 0, 'never both open');
});

test('a door never shuts on anyone: someone on the stair (or in the inner doorway) holds it open', () => {
  const D = lock(), dt = 1 / 60;
  for (let k = 0; k < 60 * 4; k++) D.step(dt, { out: 1 });
  for (let k = 0; k < 60 * 10; k++) { D.step(dt, { lockInner: 1, busyOuter: true }); assert.equal(D.o, 1); }
  assert.equal(D.i, 0, 'the inner waits');
  for (let k = 0; k < 60 * 6; k++) D.step(dt, { lockInner: 1 });
  assert.equal(D.i, 1);
  for (let k = 0; k < 60 * 10; k++) { D.step(dt, { lockOuter: 1, busyInner: true }); assert.equal(D.i, 1); }
  assert.equal(D.both, 0);
});

test('a door that cannot open (the crew door on a world with air): never opened; whoever is in the airlock gets the inner', () => {
  const D = lock(), dt = 1 / 60;
  for (let k = 0; k < 60 * 6; k++) D.step(dt, { out: 2, lockOuter: 1, outerLocked: true });
  assert.equal(D.o, 0); assert.equal(D.i, 1);
});

test('never both open, and nobody in it waits for good: 20,000 random comings and goings', () => {
  const R = rng(7), dt = 1 / 30;
  let worst = 0;
  for (let run = 0; run < 40; run++) {
    const D = lock();
    // (each person: where they are and how long they stay there; the busy flags now and then, never for long)
    const P = Array.from({ length: 1 + Math.floor(R() * 4) }, () => ({ at: 'away', left: 0, waited: 0 }));
    const places = ['away', 'out', 'lockOuter', 'lockInner', 'in'];
    for (let k = 0; k < 500; k++) {
      const s = { out: 0, in: 0, lockOuter: 0, lockInner: 0, busyOuter: R() < 0.05, busyInner: R() < 0.05 };
      for (const p of P) {
        if ((p.left -= dt) <= 0) { p.at = places[Math.floor(R() * places.length)]; p.left = R() * 8; p.waited = 0; }
        if (p.at !== 'away') s[p.at]++;
      }
      D.step(dt, s);
      // (someone in the airlock: how long until the door they want stands open)
      for (const p of P) {
        if (p.at !== 'lockOuter' && p.at !== 'lockInner') continue;
        if ((p.at === 'lockOuter' ? D.o : D.i) >= 1) p.waited = 0; else p.waited += dt;
        worst = Math.max(worst, p.waited);
      }
    }
    assert.equal(D.both, 0, 'run ' + run + ': both open in ' + D.both + ' frames');
  }
  // (the longest wait in the airlock: the other door's hold, then both doors' way shut and open, and its busy moments)
  const bound = AIRLOCK.hold + 1 / (OUTER * 0.8) + 1 / OUTER + 1 / (INNER * 0.8) + 1 / INNER + 2;
  assert.ok(worst < bound, 'the longest wait in the airlock ' + worst.toFixed(2) + ' s, under ' + bound.toFixed(2));
});

test('two in it standing still, one in each half: each gets their door in turn, again and again', () => {
  const D = lock(), dt = 1 / 30, seen = { o: 0, i: 0 };
  let was = '';
  for (let k = 0; k < 30 * 60; k++) {
    D.step(dt, { lockOuter: 1, lockInner: 1, out: 3, in: 2 });
    const now = D.o >= 1 ? 'o' : D.i >= 1 ? 'i' : '';
    if (now && now !== was) seen[now]++;
    if (now) was = now;
  }
  assert.ok(seen.o >= 4 && seen.i >= 4, 'turns in a minute: outer ' + seen.o + ', inner ' + seen.i);
  assert.equal(D.both, 0);
});

test('who wants which door, counted: the airlock first, outside near the stair, aboard near the inner door; who is in a door\'s way', () => {
  const A = airlockPlan(BP, 'airlock'), P = (x, z, o = {}) => ({ x, y: 0, z, aboard: false, near: false, patch: false, ...o });
  assert.deepEqual(airlockCount(A, [P(2.2, 3.3), P(1.5, 3.3), P(1.5, 3.0)]), { lockOuter: 1, lockInner: 2, out: 0, in: 0, busyOuter: false, busyInner: false });
  // (outside near it, on its stair: wants the outer door and is in its way; far off: nothing)
  assert.deepEqual(airlockCount(A, [P(4, 3.3, { near: true, patch: true, y: -1.0 }), P(20, 3.3)]), { lockOuter: 0, lockInner: 0, out: 1, in: 0, busyOuter: true, busyInner: false });
  // (aboard near the inner door, and in its doorway; aboard far from it: nothing)
  assert.deepEqual(airlockCount(A, [P(0.4, 3.3, { aboard: true }), P(-2, 0, { aboard: true })]), { lockOuter: 0, lockInner: 0, out: 0, in: 1, busyOuter: false, busyInner: false });
  assert.equal(airlockCount(A, [P(0.9, 3.25, { aboard: true })]).busyInner, true);
  // (in its doorway out past its room's wall: in the outer door's way; just inside the wall: not)
  assert.equal(airlockCount(A, [P(2.7, 3.35)]).busyOuter, true);
  assert.equal(airlockCount(A, [P(2.4, 3.35)]).busyOuter, false);
});

test('people in the airlock come before those waiting outside it or in the cabin: the door they want, for as long as they are in it', () => {
  const A = airlockPlan(BP, 'airlock'), dt = 1 / 60;
  // (counted: one in its inner half, two outside at the stair, one aboard by the inner door)
  const s = airlockCount(A, [{ x: 1.3, y: 0, z: 3.3 }, { x: 4.4, y: -1.74, z: 3.35, near: true }, { x: 4.6, y: -1.74, z: 3.0, near: true }, { x: 0.4, y: 0, z: 3.25, aboard: true }]);
  assert.equal(s.lockInner, 1); assert.equal(s.out, 2); assert.equal(s.in, 1);
  // (both shut: the inner opens for the one in the airlock; the outer stays shut however many wait outside, however long)
  const D = lock();
  for (let k = 0; k < 60 * 20; k++) D.step(dt, { lockInner: 1, out: 3 });
  assert.equal(D.i, 1, 'the inner open for the one in the airlock'); assert.equal(D.o, 0, 'the outer shut, three waiting outside for 20 s');
  // (the outer open, someone outside still by it, one crossed into the inner half: the outer shuts, the inner opens)
  const E = lock();
  for (let k = 0; k < 60 * 4; k++) E.step(dt, { out: 1 });
  assert.equal(E.o, 1);
  for (let k = 0; k < 60 * 8; k++) E.step(dt, { lockInner: 1, out: 2 });
  assert.equal(E.o, 0, 'shut behind her, two outside'); assert.equal(E.i, 1, 'and the inner open');
  // (the same for one in its outer half with people aboard by the inner door: the outer comes down for her)
  const F = lock();
  for (let k = 0; k < 60 * 6; k++) F.step(dt, { lockOuter: 1, in: 3 });
  assert.equal(F.o, 1); assert.equal(F.i, 0);
  assert.equal(D.both + E.both + F.both, 0, 'never both open');
});

// (MEDIC 1 round three) THE AIRLOCK'S TURN at its stair's foot, where there is no air (src/rescued.js asks it)
test('its turn at the stair\'s foot: only as many go up as it takes, counting everyone in it, on its stair or on their way; nobody while someone comes out', () => {
  const T = AIRLOCK.takes, P = (o) => ({ lock: false, stair: false, going: false, way: 'in', ...o });
  assert.ok(T >= 1, 'it takes someone');
  assert.equal(lockTurn([]), true, 'nobody about it: go');
  assert.equal(lockTurn([P({}), P({ way: 'out' }), P({ way: null })]), true, 'nobody in it or on its stair (the rest waiting, or about elsewhere)');
  // (as many in it, on its stair, or let go toward it, as it takes: wait)
  for (const k of ['lock', 'stair', 'going']) {
    assert.equal(lockTurn(Array.from({ length: T }, () => P({ [k]: true }))), false, T + ' ' + k + ': wait');
    assert.equal(lockTurn(Array.from({ length: T - 1 }, () => P({ [k]: true }))), true, (T - 1) + ' ' + k + ': go');
  }
  // (anyone in it or on its stair coming out: wait, however many it takes; the player (not known which way) counts)
  assert.equal(lockTurn([P({ lock: true, way: 'out' })], 9), false, 'someone coming out through it');
  assert.equal(lockTurn([P({ stair: true, way: 'out' })], 9), false, 'someone coming down its stair');
  assert.equal(lockTurn([P({ lock: true, way: null })], 1), false, 'the player in it, one at a time');
  assert.equal(lockTurn([P({ lock: true, way: null })], 2), true, 'the player in it, two at a time');
  // (of those waiting at its foot, the one nearer the stair first: one further back let go first would wait on them)
  assert.equal(lockTurn([P({ first: true })], 9), false, 'someone waiting nearer the stair: they first');
  assert.equal(lockTurn([P({ first: false })], 9), true, 'someone waiting further back: go');
});

// A QUEUE AT THE STAIR'S FOOT THROUGH THE MEDIC'S AIRLOCK (its blueprint's, this rule's doors): five come to the foot of
// its stair and wait while it is up; then in single file, a body 0.5 m from the next, at a walk, each stopping 0.3 m
// short of a door not open (the walls are not asked along a way: src/rescued.js shutAhead) and at the foot while the
// stair is not down. Let go as lockTurn says, everyone is through; let go all at once (as round two had it), the last
// in line stands in its doorway or on its stair, the outer door cannot shut on them and the inner cannot open: nobody moves
function queue(turn, n = 5, secs = 150) {
  const A = airlockPlan(BP, 'airlock'), D = lock(), dt = 1 / 30, z = 3.3, GAP = 0.5, V = 1.0;
  const OUTER_AT = 2.86, INNER_AT = A.inner[0], PATCH = [2.95, 4.25], FOOT = 4.6;
  const W = Array.from({ length: n }, (_, i) => ({ x: FOOT + i * GAP, go: false, done: false, waited: 0 }));
  const yOf = (x) => (x <= 2.95 ? 0 : -1.0);
  let most = 0, t = 0;
  for (; t < secs && W.some((w) => !w.done); t += dt) {
    const live = W.filter((w) => !w.done);
    const people = live.map((w) => ({ x: w.x, y: yOf(w.x), z, aboard: w.x < A.rect[2], near: w.x >= A.rect[2], patch: w.x > PATCH[0] && w.x <= PATCH[1] && D.o >= 0.97 }));
    D.step(dt, airlockCount(A, people));
    most = Math.max(most, live.filter((w) => lockHalf(A, w.x, z, yOf(w.x)) !== null).length);
    live.sort((a, b) => a.x - b.x);
    live.forEach((w, k) => {
      // (at the foot, the stair down: their turn?)
      if (!w.go && w.x >= FOOT - 1e-9 && D.o >= 0.97 && k === live.findIndex((q) => !q.go)) {
        const others = live.filter((q) => q !== w).map((q) => ({ lock: lockHalf(A, q.x, z, yOf(q.x)) !== null, stair: q.x > PATCH[0] && q.x <= PATCH[1], going: q.go && q.x > PATCH[1], way: 'in' }));
        if (turn(others)) w.go = true;
      }
      let to = w.x - V * dt;
      if (!w.go) to = Math.max(to, FOOT);
      if (k > 0) to = Math.max(to, live[k - 1].x + GAP);
      if (w.x > PATCH[1] && to <= PATCH[1] && D.o < 0.97) to = Math.max(w.x, PATCH[1] + 0.15);
      if (w.x > OUTER_AT && to <= OUTER_AT + 0.3 && D.o < 0.97) to = Math.max(Math.min(w.x, to), OUTER_AT + 0.3);
      if (w.x > INNER_AT && to <= INNER_AT + 0.3 && D.i < 0.97) to = Math.max(Math.min(w.x, to), INNER_AT + 0.3);
      if (to >= w.x - 1e-9) w.waited += dt; else w.waited = 0;
      w.x = Math.min(w.x, to);
      if (w.x < INNER_AT - 0.6) w.done = true;
    });
  }
  return { through: W.filter((w) => w.done).length, t, most, both: D.both, standing: Math.max(...W.map((w) => w.waited)) };
}
test('a queue of five at the stair\'s foot through it in turn, as many at a time as it takes; let go all at once, they stand in its way for good', () => {
  const ok = queue((o) => lockTurn(o));
  assert.equal(ok.through, 5, 'all five through: ' + JSON.stringify(ok));
  assert.ok(ok.most <= AIRLOCK.takes, 'never more in it than it takes: ' + ok.most);
  assert.equal(ok.both, 0, 'never both open');
  assert.ok(ok.t < 15 * 5, 'through in ' + ok.t.toFixed(1) + ' s');
  const all = queue(() => true);
  assert.ok(all.through < 5 && all.standing > 60 && all.most >= 3, 'all at once: ' + JSON.stringify(all));
  assert.equal(all.both, 0);
});

// THE OTHER SHIPS' AIRLOCKS, ONLY WHERE THERE IS NO AIR (the game's maker, 2026-12-01: "C: Only in space or on a world
// with no air: anywhere else their doors open as they do now"; MEDIC_1.md round four). The Explorer's: its airstair the
// outer door (kit/ships/explorer-built.js STAIR_TIME), its door into the mess the inner (a cabin door); the rule has its
// doors only away on a run (lockRuns), from the seat until up out of it again at home.
const EBP = JSON.parse(readFileSync(new URL('../kit/ships/explorer-c-row.blueprint.json', import.meta.url), 'utf8'));
const EKIT = readFileSync(new URL('../kit/ships/explorer-built.js', import.meta.url), 'utf8');
const STAIR = 1 / +EKIT.match(/export const STAIR_TIME = ([\d.]+)/)[1];
const SHIPS_SRC = readFileSync(new URL('../src/boarding.js', import.meta.url), 'utf8');
const shipLine = (id) => SHIPS_SRC.split('\n').find((l) => l.includes(`{ id: '${id}', zone: `)) || '';
// (the Explorer's airlock, a few seconds: someone standing in it by its inner door (`at`, in its blueprint), its airstair
// at `o` and going where the game sends it (`stair`: 0 up, held up away on a run; 1 down, for someone near it in its
// hangar); its inner door by the rule if lockRuns says so, else as any cabin door, open for whoever stands within its
// reach (1.6 m) -> frames with both open, when the inner door first opened, when the airstair was all the way up)
function explorerLock({ away, o = 1, stair = 0, at = [0.95, 1.75], secs = 12 }) {
  const A = airlockPlan(EBP, 'airlock'), R = makeAirlock(), dt = 1 / 30, D = { o, i: 0, both: 0, innerAt: null, upAt: null };
  for (let k = 0; k < secs / dt; k++) {
    const ruled = lockRuns('no air', away);
    if (ruled) {
      const c = airlockCount(A, [{ x: at[0], y: 0, z: at[1], aboard: false, near: false, patch: false }]);
      const g = R.step(dt, { outerT: D.o, innerT: D.i, ...c, outerLocked: away });
      D.i = move(D.i, g.inner, INNER, dt);
    } else D.i = move(D.i, Math.hypot(at[0] - A.inner[0], at[1] - A.inner[1]) < 1.6 ? 1 : 0, INNER, dt);
    D.o = move(D.o, stair, STAIR, dt);
    if (D.o > 0 && D.i > 0) D.both++;
    if (D.i > 0 && D.innerAt == null) D.innerAt = +(k * dt).toFixed(2);
    if (D.o === 0 && D.upAt == null) D.upAt = +(k * dt).toFixed(2);
  }
  return D;
}

test('where each ship\'s airlock keeps one door shut: the Medic\'s always; the Explorer\'s away on a run, not in its hangar; the Miner and the Hauler none of their own', () => {
  assert.equal(lockRuns(undefined, false), true, 'the Medic in its hangar');
  assert.equal(lockRuns(undefined, true), true, 'the Medic away on a run (and on a planet: src/planet/medicdown.js)');
  assert.equal(lockRuns('no air', false), false, 'the Explorer in its hangar: air (the bay door\'s shield holds it in)');
  assert.equal(lockRuns('no air', true), true, 'the Explorer away on a run: out in space');
  assert.match(shipLine('explorer'), /airlock: \{ room: 'airlock', outer: 'ebAirstair', where: 'no air' \}/);
  assert.match(shipLine('medic'), /airlock: \{ room: 'airlock', outer: 'mdCrewDoor' \}/);
  assert.doesNotMatch(shipLine('miner'), /airlock:/, 'the Miner\'s belly lift never opens out of its hangar');
  assert.doesNotMatch(SHIPS_SRC.split('\n').find((l) => l.includes('export const DOCKED_SHIP')) || '', /airlock:/, 'the Hauler: the station\'s airlock at the dock (question 3)');
  // (the Explorer's airlock in its blueprint: its room, its door out (the airstair, to port), its door into the mess)
  const A = airlockPlan(EBP, 'airlock');
  assert.deepEqual([A.rect, A.outer, A.inner, A.normal], [[0.5, 1, 2, 2.5], [2, 1.625], [0.5, 1.75], [1, 0]]);
});

test('the Explorer leaving for space: its airstair still folding as it goes out through the shield; someone by its inner door waits until it is up, never both open', () => {
  // (its airstair: six seconds to fold up (shutting at 0.8 of its speed), all the way down as the run begins: she came up it)
  assert.ok(1 / (STAIR * 0.8) > 6 && 1 / (STAIR * 0.8) < 6.5);
  const D = explorerLock({ away: true, o: 1, stair: 0 });
  assert.equal(D.both, 0, 'never both open');
  assert.ok(D.upAt > 6 && D.innerAt >= D.upAt && D.innerAt < D.upAt + 0.5, 'the inner door opens once the airstair is up: ' + JSON.stringify(D));
  // (as it was: the inner door open for her the whole time it folds, out through the shield (four seconds) and beyond)
  const before = explorerLock({ away: false, o: 1, stair: 0 });
  assert.ok(before.both > 6 * 30, 'before: both open ' + (before.both / 30).toFixed(1) + ' s');
  // (on the run, its airstair up and held up: she goes through as through any door)
  const up = explorerLock({ away: true, o: 0, stair: 0 });
  assert.ok(up.both === 0 && up.innerAt < 0.1, JSON.stringify(up));
});

test('the Explorer in its hangar: its doors as they always were (the airstair down for her, the inner door open as she comes to it, both at once)', () => {
  const D = explorerLock({ away: false, o: 0, stair: 1 });
  assert.ok(D.innerAt < 0.1, 'the inner door opens for her at once: ' + D.innerAt);
  assert.ok(D.both > 10 * 30, 'both open while she stands there: ' + (D.both / 30).toFixed(1) + ' s');
});
