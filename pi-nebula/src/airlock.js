// A SHIP'S AIRLOCK: ONE DOOR SHUT AT ALL TIMES. The game's maker, 2026-11-30, of the Medic's: "I think the airlock should
// keep one door closed at all times, but it can open and close them quickly". Its outer door (the Medic's: the crew
// door, its airstair) opens only while its inner door (into the cabin) is shut, and the inner only while the outer is
// shut; no slow cycle between, each door as quick as it is. No three.js: tried in node (tests/airlock.test.mjs).
//
// WHO WANTS WHICH DOOR (counted each frame by whoever drives the doors: src/boarding.js in the hangar, src/planet/
// medicdown.js where the Medic is set down):
//   - in the airlock: each person the door nearer them (the half of the airlock they stand in: lockHalf). Someone who
//     steps in from outside and walks on in crosses into the inner half: the outer door shuts behind them and the inner
//     opens. People in the airlock come first: while anyone is in it, nobody outside or in the cabin is counted;
//   - outside: someone near its outer door (as near as that door comes down for: the way's own reach), not aboard;
//   - aboard: someone in the cabin near its inner door (AIRLOCK.reach).
// THE RULE (makeAirlock: step):
//   - the door that is open (or opening) stays open while it is wanted, and shuts once it is not;
//   - both doors shut: the one wanted opens (wanted both ways: the one not opened last);
//   - wanted both ways at once, the open one shuts once it has stood fully open AIRLOCK.hold seconds, so nobody waits
//     on the other side for good;
//   - a door never shuts on anyone: while someone stands in its way (busy: on the airstair or the patch it comes down
//     on, in its doorway out past its room's wall, in the inner doorway) it stays open;
//   - a door that cannot open (locked: the Medic's crew door on a world with air, src/planet/medicdown.js) is never
//     opened; anyone in the airlock then wants the inner one.
// NOBODY TRAPPED: someone standing in the airlock always wants one of its doors and comes before everyone outside it;
// the other side is served in turn (hold), and a door stays open only for someone in its way, who can walk through it.
//
// ANOTHER SHIP'S AIRLOCK takes this with one line: its entry in src/boarding.js SHIPS, `airlock: { room, outer, where }`
// (its blueprint's airlock room, its own door to the outside, by piece; and where it keeps one door shut: lockRuns).
// THE OTHER SHIPS' AIRLOCKS, ONLY WHERE THERE IS NO AIR (the game's maker, 2026-12-01, asked whether the Explorer's
// airstair, the Miner's belly lift and the Hauler's airlock at the dock should keep one door shut at all times too: "C:
// Only in space or on a world with no air: anywhere else their doors open as they do now"). Where each is used today
// (MEDIC_1.md round four): in its hangar (air: the bay door's shield "holds the air in", kit/hangar.js), and out on a
// run (space; the Explorer never sets down anywhere on its run, the seat lets the pilot out only in its own hangar).
// THE EXPLORER'S: `where: 'no air'`, the rule from the moment its run begins (the seat: boarding.ride off) until it is
// over (up out of the seat at home), its way out held shut meanwhile (outerLocked); in its hangar otherwise, its doors
// as they were. From the run's beginning, not only once it is out through the shield: its airstair takes six seconds
// to fold up and the autopilot has it through the bay door in four (measured: 0.375 still down there), so anyone at its
// inner door then would have had both open out in space. THE MINER'S belly lift never opens out of its hangar (it comes
// down only for someone on the hangar floor while nobody is aboard; on a run someone always is), so it has no line;
// the Hauler's airlock at the dock is the station's, and whether the bridge there holds air is his to say (question 3).
//
//   airlockPlan(bp, room) -> { rect, outer: [x, z], inner: [x, z], normal: [x, z] } | null   the airlock in the ship's
//       blueprint (its frame: x, z on the deck): its room's rectangle, its door to the outside, its door into the
//       cabin, and the way out through the outer one
//   lockHalf(A, x, z, y) -> 'outer' | 'inner' | null   where a point of the ship's frame (y over the deck) is in it: the
//       half nearer each door; or not in it (its room, and its doorway out to the outer door's face, LOCK.out past it)
//   airlockCount(A, people) -> s's counts below, from the people about it: [{ x, y, z (the ship's frame, y over its
//       deck), aboard (in its cabin's rooms), near (outside, as near its outer door as it comes down for), patch (on its
//       outer door's airstair or the patch it comes down on) }]
//   makeAirlock() -> { step(dt, s) -> { outer: 0 | 1, inner: 0 | 1 } (where each door is to go), last, held }
//       s: { outerT, innerT (each 0 shut .. 1 open), lockOuter, lockInner, out, in (how many want each: above),
//            busyOuter, busyInner, outerLocked }
//   lockRuns(where, away) -> true: the rule has its doors now. where: none (the Medic's: always) or 'no air' (only
//       away on a run: away, boarding's ride off, from the seat until up out of it again at home)
//   lockTurn(others, takes) -> true: someone waiting at its outer door's stair's foot to come in may go up it now
//       (THE AIRLOCK'S TURN, below); others: everyone else about it, [{ lock (in it: lockHalf), stair (on its outer
//       door's stair or the patch it comes down on), going (let go from the stair's foot toward it, not there yet),
//       way: 'in' | 'out' | null (not known: the player), first (waiting their turn too, nearer the stair) }]
// THE NUMBERS: hold (s); reach (m), how near the inner door someone aboard wants it (the cabin's doors' own: kit/
// shipparts/cabin/door.js); out (m), how far past its room's wall the airlock's doorway runs out (the Medic's: from its
// blueprint wall at 2.5 to its outer door's frame at 2.86); y (m) over the deck, how high it is counted
// doorway (m): how near the inner door's middle someone stands in its way; takes: how many go through it at once
export const AIRLOCK = { hold: 3, reach: 1.6, out: 0.45, y: [-0.3, 2.5], doorway: 0.35, takes: 1 };

// WHERE AN AIRLOCK KEEPS ONE DOOR SHUT (SHIPS `airlock.where`, above): always (none given), or only away on a run
export const lockRuns = (where, away) => !where || (where === 'no air' && !!away);

// THE AIRLOCK'S TURN (where there is no air, people coming in from the ground wait at its stair's foot: src/rescued.js).
// Only as many go up as it takes at once (AIRLOCK.takes), counting everyone in it, on the stair or let go toward it;
// nobody goes up while anyone in it or on the stair is coming out the other way; and of those waiting at the foot, the
// one nearest the stair goes first (one further back let go first would wait on them, standing in the way, for good).
// So a few who waited together at the foot go up in turn, not all at once (MEDIC_1 round three: three to five went up
// together into its 1.5 m room; one stood in its outer doorway, the outer door could not shut on them, the inner could
// not open while it was open, and nobody moved)
export function lockTurn(others, takes = AIRLOCK.takes) {
  let n = 0;
  for (const o of others) {
    if (o.first) return false;
    if (!o.lock && !o.stair && !o.going) continue;
    if (o.way === 'out') return false;
    n++;
  }
  return n < takes;
}

export function airlockPlan(bp, room) {
  const R = (bp.rooms || []).find((r) => r.id === room); if (!R) return null;
  const doors = (bp.doors || []).filter((d) => d.rooms.includes(room));
  const outer = doors.find((d) => d.rooms.includes('outside')), inner = doors.find((d) => d !== outer && !d.rooms.includes('outside'));
  if (!outer || !inner) return null;
  const [x0, z0, x1, z1] = R.rect, [x, z] = outer.at, e = 1e-3;
  const normal = Math.abs(x - x1) < e ? [1, 0] : Math.abs(x - x0) < e ? [-1, 0] : Math.abs(z - z1) < e ? [0, 1] : [0, -1];
  return { rect: R.rect, outer: outer.at, inner: inner.at, normal, width: outer.width || 0.8 };
}
export function lockHalf(A, x, z, y = 0) {
  if (!A || y < AIRLOCK.y[0] || y > AIRLOCK.y[1]) return null;
  const [x0, z0, x1, z1] = A.rect, [nx, nz] = A.normal, o = AIRLOCK.out;
  // (its room, and out through its doorway to past the outer door, within the doorway's width)
  const inRoom = x >= x0 && x <= x1 && z >= z0 && z <= z1;
  const past = (x - A.outer[0]) * nx + (z - A.outer[1]) * nz, across = Math.abs((x - A.outer[0]) * nz - (z - A.outer[1]) * nx);
  if (!inRoom && !(past >= 0 && past <= o && across <= A.width / 2 + 0.1)) return null;
  const dO = Math.hypot(x - A.outer[0], z - A.outer[1]), dI = Math.hypot(x - A.inner[0], z - A.inner[1]);
  return dO <= dI ? 'outer' : 'inner';
}

export function airlockCount(A, people) {
  const s = { lockOuter: 0, lockInner: 0, out: 0, in: 0, busyOuter: false, busyInner: false };
  for (const p of people) {
    const h = lockHalf(A, p.x, p.z, p.y), dI = Math.hypot(p.x - A.inner[0], p.z - A.inner[1]);
    if (h === 'outer') s.lockOuter++;
    else if (h === 'inner') s.lockInner++;
    else if (p.aboard) { if (dI < AIRLOCK.reach && p.y > AIRLOCK.y[0] && p.y < AIRLOCK.y[1]) s.in++; }
    else if (p.near) s.out++;
    if (p.patch && h !== 'inner') s.busyOuter = true;
    // (in its doorway out past its room's wall, at the outer door: the airstair swings up to there)
    if (h === 'outer' && (p.x - A.outer[0]) * A.normal[0] + (p.z - A.outer[1]) * A.normal[1] > 0) s.busyOuter = true;
    if (dI < AIRLOCK.doorway && p.y > AIRLOCK.y[0] && p.y < AIRLOCK.y[1]) s.busyInner = true;
  }
  return s;
}

export function makeAirlock() {
  // (last: the door opened last; held: how long the open one has stood fully open; giving: the open one shutting for
  // the other side's turn, kept shutting until it is shut)
  const st = { last: null, held: 0, giving: null };
  function step(dt, s) {
    const inLock = s.lockOuter + s.lockInner > 0;
    let wO = inLock ? s.lockOuter > 0 : s.out > 0, wI = inLock ? s.lockInner > 0 : s.in > 0;
    if (s.outerLocked) { if (inLock) wI = true; wO = false; }
    const oT = s.outerT, iT = s.innerT;
    let goal = { outer: 0, inner: 0 };
    // (both open: never by this rule; shut whichever has nobody in its way)
    if (oT > 0 && iT > 0) { goal = s.busyInner ? { outer: 0, inner: 1 } : { outer: s.busyOuter ? 1 : 0, inner: 0 }; st.held = 0; return goal; }
    const open = oT > 0 ? 'outer' : iT > 0 ? 'inner' : null;
    if (open) {
      const t = open === 'outer' ? oT : iT, want = open === 'outer' ? wO : wI, other = open === 'outer' ? wI : wO, busy = open === 'outer' ? s.busyOuter : s.busyInner;
      st.held = t >= 1 ? st.held + dt : 0;
      if (other && want && st.held >= AIRLOCK.hold) st.giving = open;
      if (st.giving !== open || !other) st.giving = null;
      const stay = busy || (want && st.giving !== open);
      goal[open] = stay ? 1 : 0;
      st.last = open;
      return goal;
    }
    st.held = 0; st.giving = null;
    // (both shut: the one wanted; wanted both ways, the one not opened last)
    if (wO && wI) goal[st.last === 'outer' ? 'inner' : 'outer'] = 1;
    else if (wO) goal.outer = 1;
    else if (wI) goal.inner = 1;
    return goal;
  }
  return { step, get last() { return st.last; }, get held() { return st.held; } };
}
