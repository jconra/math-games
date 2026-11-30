// MATHBALL (src/mathball/): the rule sets and every rule change pass the ball check; the balls come to rest showing
// their numbers to the camera, upright, and never turn while it looks at them; the other player keeps up with a slow
// player and a quick one alike without running away with it; the light bar reaches each goal on its time.
//   node --test pi-nebula/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { LADDER, SETS, ORDER, RANGES, rangeOf, startGoals } from '../src/mathball/ladder.js';
import { ruleOf, fits, goalsFor, checkSet, dealable, pickChange, crowded, wholeNote } from '../src/mathball/rules.js';
import { makeBalls, facing, PHYS, qrand, flightPath, lobTime } from '../src/mathball/physics.js';
import { makeRound, OTHER, ROUND, holdPoint, throwFrom } from '../src/mathball/game.js';
import { simPlayer, playRound } from '../src/mathball/sim.js';
import { COURT, GOALS, PORTS, STATIONS, TRACK, barAt, inside, WALLS, clampIn, housingAt } from '../src/mathball/court.js';
import { housed } from '../src/mathball/hands.js';
import { seeded } from '../../mathwood-valley/src/levels/kit.js';
import { SKILLS as SKILL_OF, skillOf } from '../src/mathball/skill.js';
import { ROSTER, ROOM_CREW } from '../src/life.js';

const valid = (rules, ball) => { const n = goalsFor(rules, ball).length; return n >= 1 && n < rules.length; };
const onCourt = (G) => G.balls.filter((b) => ['air', 'roll', 'rest', 'turn', 'held'].includes(b.mode) && !b.fading);

// ── the rule sets and the levels ───────────────────────────────────────────────────────────────────────────────────
test('the ladder: the game\'s maker\'s sets in his order, each level taking its rules from his range of the sets', () => {
  // his table (MB-2: "1: 1 / 2: 1, 2 / 3: 2, 3 / 4: 2, 3, 4 / 5: 3, 4, 5 / 6: 3, 4, 5, 6"), and his pattern on after it
  assert.deepEqual(RANGES.slice(0, 6), [[1, 1], [1, 2], [2, 3], [2, 4], [3, 5], [3, 6]]);
  for (let n = 1; n <= 12; n++) assert.deepEqual(rangeOf(n), [Math.ceil(n / 2), n], 'level ' + n);
  const keys = ORDER.filter((k) => SETS[k]);
  assert.deepEqual(LADDER.map((L) => L.key), keys);
  LADDER.forEach((L, i) => { const [lo, hi] = rangeOf(i + 1); assert.deepEqual(L.sets, keys.slice(lo - 1, hi), L.key); });
  assert.deepEqual(LADDER[0].sets, ['oddeven'], 'level 1: the first set only');
  for (const L of LADDER.slice(1)) assert.ok(L.sets.length >= 2, `${L.key}: a range`);
  // the sets: his easy ones, then multiples 2, 3, 5, 10; 4, 6, 9, 11; 7, 8, 12; squares; the sixth only hard rules
  for (const r of ['even', 'odd', 'less:5', 'more:10']) assert.ok(SETS.oddeven.rules.includes(r));
  assert.deepEqual(SETS.tables1.rules, ['mult:2', 'mult:3', 'mult:5', 'mult:10']);
  assert.deepEqual(SETS.tables2.rules, ['mult:4', 'mult:6', 'mult:9', 'mult:11']);
  for (const k of [7, 8, 12]) assert.ok(SETS.tables3.rules.includes('mult:' + k));
  assert.ok(SETS.squares.rules.includes('square'));
  const sixth = SETS[keys[5]];
  assert.ok(sixth.rules.includes('prime') && sixth.rules.includes('square'));
  for (const r of sixth.rules) assert.ok(!/^(even|odd|less|more)/.test(r), 'the sixth set has only hard rules: ' + r);
  // after them: fractions, decimals, and the two together (balls written '3/4', '0.75')
  assert.deepEqual(keys.slice(6), ['fractions', 'decimals', 'sameamount']);
  assert.ok(SETS.fractions.pool.every((b) => /^\d+\/\d+$/.test(b)));
  assert.ok(SETS.decimals.pool.every((b) => /^\d*\.\d+$/.test(b)));
  // every rule reads, with a whole ball, a fraction and a decimal
  for (const L of LADDER) for (const r of L.rules) {
    const R = ruleOf(r);
    assert.ok(R.say && R.help && R.list && R.sign.length >= 1, r);
    for (const b of [12, '3/4', '2/4', '0.7', '2.6']) assert.ok(!/NaN|undefined|Infinity/.test(`${R.say} ${R.help} ${R.list} ${R.why(b)}`), `${r} with ${b}: ${R.why(b)}`);
  }
  // the levels climb the school guide
  for (let i = 1; i < LADDER.length; i++) assert.ok(LADDER[i].grade >= LADDER[i - 1].grade, LADDER[i].key);
});

test('a fraction or a decimal that comes to a whole number goes in whole-number goals too (3/3 is 1, a factor of 36); one that does not, never', () => {
  // (the game's maker, 2026-11-17: "Whole-number goals take it too"; before, only a ball written as a whole number did)
  for (const [r, b] of [['fact:36', '3/3'], ['fact:48', '4/4'], ['odd', '2/2'], ['square', '4/4'], ['cube', '3/3'], ['prime', '6/3'], ['even', '6/3'], ['mult:1', '3/3'], ['mult:2', '6/3'], ['fact:60', '6/3']]) assert.equal(fits(r, b), true, `${b} in ${r}`);
  for (const r of ['odd', 'even', 'square', 'cube', 'prime', 'fact:48', 'fact:60', 'mult:1', 'mult:2']) for (const b of ['0.5', '3/4', '1/2', '2.5']) assert.equal(fits(r, b), false, `${b} in ${r}`);
  for (const [r, b] of [['even', '3/3'], ['prime', '4/4'], ['mult:2', '3/3'], ['fact:48', '10/2']]) assert.equal(fits(r, b), false, `${b} in ${r}`);
  for (const b of ['4/4', '2/2', '1']) assert.equal(fits('eq:1', b), true, b);
  assert.equal(fits('fact:48', '1'), true); assert.equal(fits('eq:1/2', '0.5'), true); assert.equal(fits('eq:1/2', '2/4'), true);
  // its line says the number it comes to first, then the reason in that number's own words
  assert.equal(ruleOf('fact:36').why('3/3'), '3/3 is 1. 1 is a factor of 36: 1 × 36 = 36.');
  assert.equal(ruleOf('even').why('3/3'), '3/3 is 1. 1 is odd: it ends in 1.');
  assert.equal(ruleOf('fact:48').why('3/4'), '3/4 is not a whole number, so it is not a factor of 48.');
  // Help says so at a whole-number goal, but only on a court that has a fraction or a decimal ball
  assert.match(wholeNote('fact:36', [4, '3/3', 9]), /3\/3 is 1/);
  assert.equal(wholeNote('fact:36', [4, 9, 12]), ''); assert.equal(wholeNote('eq:1', [4, '3/3']), ''); assert.equal(wholeNote('more:1/2', ['0.5', 3]), '');
});

test('the reasons for fraction and decimal goals are in plain words: "is more than", never "against" or "wholes"', () => {
  // (a blind look at a round read "21 wholes against 1": lost on a nine-year-old)
  for (const L of LADDER) for (const r of L.rules) for (const b of L.pool) {
    const w = ruleOf(r).why(b);
    assert.ok(!/ against |\bwholes\b/.test(w), `${r} with ${b}: ${w}`);
  }
  const why = (r, b) => ruleOf(r).why(b);
  assert.equal(why('less:1.5', 21), '21 is not less than 1.5: 1.5 is less than 2.');
  assert.equal(why('less:1.5', '2/4'), '2/4 is less than 1.5: 2/4 is 0.5, less than 1.');
  assert.equal(why('less:1.5', 1), '1 is less than 1.5: 1.5 is 1 and 5 tenths.');
  assert.equal(why('more:2.5', '2.7'), '2.7 is more than 2.5: 7 tenths is more than 5 tenths.');
  assert.equal(why('more:2.5', '2.5'), '2.5 is 2.5 itself, not more than 2.5.');
  assert.equal(why('more:1/2', '0.6'), '0.6 is more than 1/2: 1/2 is 0.5, and 6 tenths is more than 5 tenths.');
  assert.equal(why('less:1/4', '3/4'), '3/4 is not less than 1/4: 3 quarters is more than 1 quarter.');
  assert.equal(why('eq:1', '3/4'), '3/4 is not equal to 1: the top number, 3, is less than the bottom one, 4: less than one whole.');
  // (a second blind look: "1 tenths rounds down", a decimal in a fractions round, "1/5 is 4/20 and 1/4 is 5/20")
  assert.equal(why('round:4', '4.1'), '4.1 rounds to 4: the first digit after the point, 1, is under 5, so it rounds down.');
  assert.equal(why('round:3', '2.6'), '2.6 rounds to 3: the first digit after the point, 6, is 5 or more, so it rounds up.');
  assert.equal(why('more:2.5', '2.1'), '2.1 is not more than 2.5: 1 tenth is less than 5 tenths.');
  assert.equal(why('less:1/2', '1/5'), '1/5 is less than 1/2: half of 5 is 2 and a half, and 1 is less.');
  assert.equal(why('less:1/4', '1/5'), '1/5 is less than 1/4: cut into 5, the parts are smaller than cut into 4.');
  for (const L of LADDER) for (const r of L.rules) for (const b of L.pool) assert.ok(!/\b1 (tenths|hundredths)\b/.test(ruleOf(r).why(b)), `${r} with ${b}: ${ruleOf(r).why(b)}`);
});

test('every level starts its rounds with four goals that pass the ball check, drawn from all its sets', () => {
  const rand = seeded(5);
  for (const L of LADDER) {
    const seen = new Set();
    for (let k = 0; k < 60; k++) {
      const g = startGoals(L, rand), deal = dealable(g, L.pool), c = checkSet(g, deal), C = crowded(g, L.pool);
      assert.equal(new Set(g).size, 4, `${L.key}: two goals alike`);
      assert.ok(deal.length >= 12, `${L.key}: only ${deal.length} balls to deal with ${g}`);
      assert.ok(c.ok, `${L.key} ${g}: ${JSON.stringify({ none: c.none, every: c.every, dead: c.dead })}`);
      assert.ok(c.choice >= 2, `${L.key} ${g}: only ${c.choice} balls fit more than one goal`);
      assert.deepEqual([C.broad, C.alike], [[], []], `${L.key} ${g}: a catch-all goal or two alike`);
      assert.ok(g.some((r) => SETS[L.own].rules.includes(r)), `${L.key} ${g}: nothing of its own set`);
      for (const r of g) seen.add(L.sets.find((s) => SETS[s].rules.includes(r)));
    }
    assert.deepEqual([...seen].sort(), [...L.sets].sort(), `${L.key}: every set of its range comes up`);
  }
  // the idle court's goals (and the levels page's example) are a level's own too
  for (const L of LADDER) assert.ok(L.goals.length === 4 && L.goals.every((r) => L.rules.includes(r)), L.key);
  // a court of fractions and whole numbers never has a catch-all ("more than 1/2" takes every whole number)
  const C = crowded(['more:1/2', 'eq:1/2', 'mult:7', 'prime'], [...SETS.tables3.pool, ...SETS.fractions.pool]);
  assert.deepEqual(C.broad, ['more:1/2']);
  // (and a decimal rule that takes the whole numbers: "more than 2.5" beside "factors of 36")
  const D = LADDER.find((L) => L.key === 'decimals');
  assert.ok(crowded(['more:2.5', 'less:1.5', 'fact:36', 'round:4'], D.pool).broad.includes('more:2.5'));
  assert.deepEqual(crowded(['round:3', 'less:1.5', 'fact:36', 'between:0:1'], D.pool).broad, []);
  assert.deepEqual(crowded(['even', 'mult:2', 'less:5', 'more:10'], SETS.tables1.pool).alike, [['even', 'mult:2']]);
});

test('every rule change keeps the balls on the court passing (or swaps out the few it cannot), never the ones in a hand', () => {
  const rand = seeded(41);
  for (const L of LADDER) {
    let safe = 0, tries = 0, crowd = 0, kept = 0;
    for (let k = 0; k < 120; k++) {
      const goals = startGoals(L, rand), deal = dealable(goals, L.pool);
      const balls = []; while (balls.length < 8) { const b = deal[Math.floor(rand() * deal.length)]; if (!balls.includes(b)) balls.push(b); }
      const held = [balls[0]];
      for (let at = 0; at < 4; at++) {
        const ch = pickChange(goals, at, L.pool, balls.slice(1), { held, rand, spares: L.rules, theme: L.theme, plain: L.plain, wait: true }); tries++;
        // (no change yet only for a ball in a hand that this goal alone takes and nothing else of the level could take
        // without a catch-all goal: the change waits for the throw, never made under a player's feet)
        if (!ch) { kept++; continue; }
        assert.notEqual(ch.rule, goals[at]);
        assert.ok(valid(ch.rules, held[0]), `${L.key}: the ball in a hand (${held[0]}) lost its goal`);
        // the balls left on the court all pass; the ones swapped out are exactly the ones that would not
        for (const b of balls.slice(1)) assert.equal(valid(ch.rules, b), !ch.strand.includes(b), `${L.key}: ${b}`);
        if (ch.safe) safe++;
        // the pool can still feed every goal after the change
        const d2 = dealable(ch.rules, L.pool);
        for (const r of ch.rules) assert.ok(d2.some((b) => fits(r, b)), `${L.key}: nothing could ever go in ${r}`);
        // (past the first levels a change never brings in a plainer rule: no more than or less than a whole number, but
        // 1: a fraction less than one)
        if (!L.plain) assert.ok(!/^(even|odd)$|^(less|more):(?!1$)\d+$/.test(ch.rule) || L.rules.includes(ch.rule), `${L.key}: ${ch.rule}`);
        const C = crowded(ch.rules, L.pool); if (C.broad.length || C.alike.length) crowd++;
      }
    }
    assert.ok(safe / (tries - kept) > 0.6, `${L.key}: only ${safe} of ${tries - kept} changes keep every ball`);
    assert.ok(kept / tries < 0.1, `${L.key}: ${kept} of ${tries} changes had to wait for the ball in a hand`);
    assert.ok(crowd / tries < 0.06, `${L.key}: ${crowd} of ${tries} changes made a catch-all goal or two alike`);
  }
});

test('in whole rounds, after every rule change every ball on the court (and in a hand) fits a goal and never all four', () => {
  const rand = seeded(7);
  for (const S of LADDER) for (let r = 0; r < 2; r++) {
    const G = makeRound({ set: S, rand, other: { level: 1 } }), P = simPlayer({ rand, think: [1, 3], aim: [0.6, 1.5] });
    let changes = 0;
    for (let t = 0; t < 140 && G.phase !== 'end'; t += 1 / 30) {
      const you = P.step(G, 1 / 30);
      G.step(1 / 30, { eye: [you.x, 2.6, you.z + 3], sees: () => true, you });
      const ev = G.take();
      if (ev.some((e) => e.type === 'change')) changes++;
      for (const b of onCourt(G)) assert.ok(valid(G.goals.map((g) => g.rule), b.num), `${S.key} at ${G.t.toFixed(1)} s: ${b.num} (${b.mode}) with ${G.goals.map((g) => g.rule)}`);
    }
    assert.equal(G.phase, 'end', S.key);
    assert.equal(changes, 4, `${S.key}: ${changes} rule changes`);
  }
});

// ── the light bar ──────────────────────────────────────────────────────────────────────────────────────────────────
test('the light bar: a lap of the room is a round; it reaches each goal on its time, one every 30 seconds', () => {
  assert.deepEqual(STATIONS.map((s) => s.t), [15, 45, 75, 105]);
  assert.deepEqual(STATIONS.map((s) => GOALS[s.goal].key), ['SW', 'NW', 'NE', 'SE']);
  for (const s of STATIONS) assert.ok(Math.abs(barAt(s.t) - s.s) < 1e-9);
  let last = -1; for (let t = 0; t <= COURT.bar.lap; t += 0.5) { const s = barAt(t); assert.ok(s >= last - 1e-9); last = s; }
  assert.equal(barAt(0), 0); assert.ok(Math.abs(barAt(COURT.bar.lap) - TRACK.len) < 1e-9);
  // the goals are where the game's maker picked: four, two at each end, about 8.1 m from the middle
  for (const g of GOALS) assert.ok(Math.abs(g.dist - 8.1) < 0.15, `${g.key} ${g.dist}`);
  for (const P of PORTS) assert.ok(Math.abs(inside(P.at[0], P.at[2])) < 1e-6);
});

// ── the balls ──────────────────────────────────────────────────────────────────────────────────────────────────────
test('the weighted ball: no ball ever comes to rest with its number more than 20 degrees off the camera, or leaning', () => {
  const rand = seeded(19);
  let n = 0, worst = 0;
  for (let run = 0; run < 40; run++) {
    const W = makeBalls({ rand }), eye = [(rand() - 0.5) * 8, 1.8 + rand() * 2.8, (rand() - 0.5) * 15];
    const balls = [];
    for (let i = 0; i < 8; i++) { const b = W.add({ id: i, num: i }); W.launch(PORTS[(i + run) % PORTS.length], b, rand); balls.push(b); }
    // (the camera drifts a little while they settle, as it does behind a walking player)
    for (let t = 0; t < 25 && !balls.every((b) => b.mode === 'rest'); t += 1 / 60) {
      eye[0] += Math.sin(t * 0.7) * 0.01;
      W.step(1 / 60, { eye, sees: () => true });
      for (const b of balls) if (b.mode === 'rest' && !b.checked) {
        b.checked = true; n++;
        const f = facing(b, eye); worst = Math.max(worst, f.angle, f.tilt);
        assert.ok(f.angle <= 20 && f.tilt <= 20, `run ${run} ball ${b.id}: ${f.angle.toFixed(1)} degrees off, leaning ${f.tilt.toFixed(1)}`);
        assert.ok(inside(b.p[0], b.p[2]) > PHYS.r - 0.02, 'a ball came to rest in a wall');
      }
    }
    assert.ok(balls.every((b) => b.mode === 'rest'), `run ${run}: not all at rest after 25 s`);
  }
  assert.equal(n, 320); assert.ok(worst <= PHYS.restAngle + 0.5, `the worst: ${worst}`);
});

test('a ball at rest in view never turns by itself; out of view it turns back to face the camera', () => {
  const rand = seeded(23), W = makeBalls({ rand }), b = W.add({ id: 1, num: 7 });
  W.launch(PORTS[0], b, rand);
  let eye = [0, 2.6, 7];
  for (let t = 0; t < 20 && b.mode !== 'rest'; t += 1 / 60) W.step(1 / 60, { eye, sees: () => true });
  assert.equal(b.mode, 'rest');
  // the camera walks round it, looking at it all the while: the ball keeps still
  const q0 = [...b.q];
  for (let t = 0; t < 3; t += 1 / 60) { eye = [b.p[0] + Math.sin(t) * 5, 2.6, b.p[2] + Math.cos(t) * 5]; W.step(1 / 60, { eye, sees: () => true }); }
  assert.deepEqual(b.q, q0);
  const off = facing(b, eye).angle; assert.ok(off > 25, `the camera went round it (${off.toFixed(1)} degrees off)`);
  // the camera turns away: it turns back to face where the camera now is, quietly
  for (let t = 0; t < 2; t += 1 / 60) W.step(1 / 60, { eye, sees: () => false });
  const f = facing(b, eye);
  assert.ok(f.angle <= 20 && f.tilt <= 20, `${f.angle.toFixed(1)} / ${f.tilt.toFixed(1)}`);
  assert.equal(b.mode, 'rest');
});

// ── the other player ───────────────────────────────────────────────────────────────────────────────────────────────
const SKILLS = {
  slow: { think: [4, 8], aim: [3, 6], acc: 0.65 },
  mid: { think: [2, 4.5], aim: [1.2, 3], acc: 0.8 },
  quick: { think: [0.8, 2], aim: [0.5, 1.2], acc: 0.95 },
};
function rounds(skill, level, n, seed) {
  const rand = seeded(seed), out = [];
  let rate = OTHER.youRate;
  for (let r = 0; r < n; r++) {
    const G = makeRound({ set: LADDER[r % LADDER.length], rand, other: { level }, youRate: rate });
    const res = playRound(G, simPlayer({ ...SKILLS[skill], rand }));
    rate = G.rateAfter();
    if (r >= 2) out.push(res);   // (the first two rounds find the player's pace, as a new player's do)
  }
  return out;
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

test('the other player is fair: at each level the score gap stays small on average, for slow and quick players alike', () => {
  const report = [];
  for (const skill of Object.keys(SKILLS)) for (let level = 0; level < 3; level++) {
    const R = rounds(skill, level, 12, 100 + level * 7 + skill.length), gaps = R.map((r) => r.them - r.you);
    const m = mean(gaps), abs = mean(gaps.map(Math.abs)), most = Math.max(...gaps.map(Math.abs));
    report.push(`${skill}/${OTHER.levels[level].key}: you ${mean(R.map((r) => r.you)).toFixed(1)}, them ${mean(R.map((r) => r.them)).toFixed(1)}, gap ${m.toFixed(2)}`);
    // nobody steamrolls: the gap is a few balls at most, on average and in any one round
    assert.ok(abs <= 3, `${skill}/${level}: the gap averaged ${abs.toFixed(2)}`);
    assert.ok(most <= 8, `${skill}/${level}: a round ended ${most} apart`);
    // the easier player tends to lose to you, the harder to beat you, the middle one about even
    if (level === 0) assert.ok(m < 0.5, `${skill}: the easier one wins on average (${m.toFixed(2)})`);
    if (level === 1) assert.ok(Math.abs(m) <= 1.6, `${skill}: the fair match is not even (${m.toFixed(2)})`);
    if (level === 2) assert.ok(m > -0.5, `${skill}: the harder one loses on average (${m.toFixed(2)})`);
    // and every player has a chance: it never wins or loses every round
    if (level === 1) assert.ok(gaps.some((g) => g <= 0) && gaps.some((g) => g >= 0), `${skill}: always the same winner`);
  }
  console.log('    ' + report.join('\n    '));
});

// ── MATHBALL SKILL (skill.js): everyone's own, 1 to 10; a higher skill scores faster, and nobody is stomped ─────────
test('everyone has a Mathball skill, 1 to 10, the same every time; the start card\'s three keep their order', () => {
  for (const R of [...ROSTER, ...ROOM_CREW]) {
    const k = skillOf(R.id);
    assert.ok(Number.isInteger(k) && k >= 1 && k <= 10, `${R.id}: ${k}`);
    assert.equal(SKILL_OF[R.id], k, `${R.id} has a skill of their own in skill.js`);
  }
  assert.ok(skillOf('visitor-ola') < skillOf('pilot-sol') && skillOf('pilot-sol') < skillOf('vega'));
  assert.equal(skillOf('vega'), 10);
  // (someone new, a rescued survivor: worked out from who they are, the same every time, never above the Captain)
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const who = { id: 'rescued-' + i, def: { look: { suit: 'civilian', head: 't' + (i % 12), hair: ['buzz', 'wavy', 'afro'][i % 3], colours: { skin: '#' + (0x400000 + i * 7919).toString(16).slice(0, 6) } } } };
    const k = skillOf(who.id, who); seen.add(k);
    assert.ok(Number.isInteger(k) && k >= 1 && k <= 9, `${who.id}: ${k}`);
    assert.equal(skillOf('rescued-' + (i + 500), { def: { look: JSON.parse(JSON.stringify(who.def.look)) } }), k, 'the same look, the same skill, whatever their number');
  }
  assert.ok(seen.size >= 7, 'the rescued are not all the same: ' + [...seen]);
  assert.equal(skillOf('someone-new'), skillOf('someone-new'));
});

test('the old three levels are three points on the skill scale and play as they did', () => {
  const old = [{ share: 0.76, acc: 0.74, run: 3.5 }, { share: 0.9, acc: 0.85, run: 3.9 }, { share: 1.06, acc: 0.93, run: 4.3 }];
  [3, 6, 10].forEach((k, i) => { const B = OTHER.atSkill(k); assert.equal(B.share, old[i].share); assert.equal(B.acc, old[i].acc); assert.equal(B.run, old[i].run); assert.equal(B.key, OTHER.levels[i].key); });
  // (a round at the old level and at its skill: the same round, ball for ball)
  for (let i = 0; i < 3; i++) {
    const a = playRound(makeRound({ set: LADDER[2], rand: seeded(40 + i), other: { level: i } }), simPlayer({ rand: seeded(70 + i) }));
    const b = playRound(makeRound({ set: LADDER[2], rand: seeded(40 + i), other: { skill: [3, 6, 10][i] } }), simPlayer({ rand: seeded(70 + i) }));
    assert.deepEqual(a, b);
  }
  // (up the scale, every part of it climbs)
  for (let k = 2; k <= 10; k++) for (const f of ['share', 'acc', 'run']) assert.ok(OTHER.atSkill(k)[f] > OTHER.atSkill(k - 1)[f], `${f} at ${k}`);
});

function skillRounds(player, skill, n, seed) {
  const rand = seeded(seed), out = [];
  let rate = OTHER.youRate;
  for (let r = 0; r < n; r++) {
    const G = makeRound({ set: LADDER[r % LADDER.length], rand, other: { skill }, youRate: rate });
    const res = playRound(G, simPlayer({ ...SKILLS_P[player], rand }));
    rate = G.rateAfter();
    if (r >= 2) out.push(res);
  }
  return out;
}
const SKILLS_P = { slow: { think: [4, 8], aim: [3, 6], acc: 0.65 }, mid: { think: [2, 4.5], aim: [1.2, 3], acc: 0.8 }, quick: { think: [0.8, 2], aim: [0.5, 1.2], acc: 0.95 } };
test('at every skill nobody is stomped and nobody is handed the win; a higher skill scores more', () => {
  const report = [];
  for (const player of Object.keys(SKILLS_P)) {
    const gapAt = {};
    for (const skill of [1, 4, 7, 10]) {
      const R = skillRounds(player, skill, 12, 300 + skill * 11 + player.length), gaps = R.map((r) => r.them - r.you);
      const m = mean(gaps), abs = mean(gaps.map(Math.abs)), most = Math.max(...gaps.map(Math.abs));
      gapAt[skill] = m;
      report.push(`${player}/skill ${skill}: you ${mean(R.map((r) => r.you)).toFixed(1)}, them ${mean(R.map((r) => r.them)).toFixed(1)}, gap ${m.toFixed(2)}`);
      assert.ok(abs <= 3, `${player}/${skill}: the gap averaged ${abs.toFixed(2)}`);
      assert.ok(most <= 8, `${player}/${skill}: a round ended ${most} apart`);
      // (a 1 still tries: it scores most of what the player does; a 10 can still be beaten or held to a draw)
      assert.ok(mean(R.map((r) => r.them)) >= 0.6 * mean(R.map((r) => r.you)), `${player}/${skill}: it hardly scored`);
      assert.ok(R.some((r) => r.you >= r.them), `${player}/${skill}: the player never won or drew`);
      if (skill === 1) assert.ok(m < 0, `${player}: a 1 wins on average (${m.toFixed(2)})`);
      if (skill === 10) assert.ok(m > -0.5, `${player}: a 10 loses on average (${m.toFixed(2)})`);
    }
    assert.ok(gapAt[10] > gapAt[1], `${player}: a 10 does no better than a 1`);
  }
  console.log('    ' + report.join('\n    '));
});

test('the other player takes a ball the player keeps passing over', () => {
  const rand = seeded(3), S = SETS.oddeven;
  let taken = 0, passed = 0;
  for (let r = 0; r < 4; r++) {
    // (this player never picks an odd number: those are passed over again and again)
    const G = makeRound({ set: S, rand, other: { level: 1 } }), P = simPlayer({ rand, avoid: (n) => n % 2 === 1, think: [0.5, 1.5], aim: [0.4, 1] });
    const grabbed = [];
    for (let t = 0; t < 130 && G.phase !== 'end'; t += 1 / 30) {
      const you = P.step(G, 1 / 30);
      const before = G.other.holding;
      G.step(1 / 30, { eye: [you.x, 2.6, you.z + 3], sees: () => true, you });
      for (const e of G.take()) if (e.type === 'got' && e.who === 'them') { const b = G.balls.find((x) => x.id === e.ball); if (b) grabbed.push(b.passed); }
      void before;
    }
    passed += grabbed.length; taken += grabbed.filter((p) => p >= OTHER.passed).length;
  }
  assert.ok(taken >= 4, `it took ${taken} passed-over balls of ${passed} it picked`);
});

test('the other player never just stands still while it waits: it jogs about and turns', () => {
  const rand = seeded(5);
  const G = makeRound({ set: SETS.tables1, rand, other: { level: 0 } }), P = simPlayer({ rand, think: [3, 6], aim: [2, 4] });
  let still = 0, longest = 0, lastH = G.other.heading;
  for (let t = 0; t < 120 && G.phase !== 'end'; t += 1 / 30) {
    const you = P.step(G, 1 / 30);
    G.step(1 / 30, { eye: [you.x, 2.6, you.z + 3], sees: () => true, you });
    const O = G.other, moving = Math.hypot(O.vx, O.vz) > 0.15 || Math.abs(O.heading - lastH) > 0.01 || O.holding;
    lastH = O.heading;
    still = moving ? 0 : still + 1 / 30; longest = Math.max(longest, still);
  }
  assert.ok(longest < 1.5, `it stood still for ${longest.toFixed(1)} s`);
});

test('the court: every wall faces in, the goals sit across the corners, the ports in the long walls', () => {
  for (const W of WALLS) assert.ok(W.n[0] * -W.mid[0] + W.n[1] * -W.mid[1] > 0, W.name);
  assert.deepEqual(GOALS.map((g) => g.wall).sort(), [1, 3, 5, 7]);
  assert.ok(Math.abs(COURT.hz * 2 - 17.52) < 0.01 && Math.abs(COURT.hx * 2 - 9.6) < 1e-9);
  for (const p of PORTS) assert.ok(Math.abs(Math.abs(p.at[0]) - COURT.hx) < 1e-9);
  assert.ok(ROUND.start >= 6 && ROUND.most >= ROUND.start);
});

// ── the aiming arc ─────────────────────────────────────────────────────────────────────────────────────────────────
// (the game's maker: "a targeting arc to show your projected throw"): what the arc shows is the throw the player gets
// (the arc's point at a moment of the flight: its points are every third step of 1/120 s, the first at the hand)
// (the last point is where it ends, at path.t: off that grid)
const arcAt = (path, t) => {
  const last = path.pts.length - 1, at = (j) => (j === last ? path.t : j * 3 / PHYS.hz);
  let j0 = Math.min(last - 1, Math.floor(t * PHYS.hz / 3)); while (j0 > 0 && at(j0) > t) j0--;
  const j1 = j0 + 1, f = Math.max(0, Math.min(1, (t - at(j0)) / Math.max(1e-9, at(j1) - at(j0))));
  return [0, 1, 2].map((a) => path.pts[j0][a] + (path.pts[j1][a] - path.pts[j0][a]) * f);
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('the aiming arc is the throw: into a goal, the ball flies along the arc and ends where it does', () => {
  const rand = seeded(11);
  for (let k = 0; k < 40; k++) {
    const g = GOALS[k % 4], at = clampIn((rand() - 0.5) * 9, (rand() - 0.5) * 17, 0.5);
    const from = throwFrom(at[0], at[1], g.aim), T = lobTime(from, g.aim), path = flightPath(from, g.aim, T);
    assert.equal(path.hit, 'goal');
    // (the arc ends in the goal's mouth: past its face, inside its width and height)
    const e = [path.end[0] - g.mid[0], path.end[2] - g.mid[1]], front = e[0] * g.n[0] + e[1] * g.n[1], across = e[0] * g.u[0] + e[1] * g.u[1];
    assert.ok(front < 0.05 && Math.abs(across) < COURT.goal.w / 2 - PHYS.r && path.end[1] > PHYS.r && path.end[1] < COURT.goal.h - PHYS.r, `the arc ends in the mouth (${front.toFixed(2)}, ${across.toFixed(2)}, ${path.end[1].toFixed(2)})`);
    // the real throw, stepped as a round steps it (frames of 1/60 s)
    const W = makeBalls({ rand }), b = W.add({ id: 1, num: 4 });
    W.throwTo(b, from, g.aim, T);
    let worst = 0;
    for (let i = 0; i < 400 && b.fly.t < T; i++) { W.step(1 / 60, {}); if (b.fly.t < T) worst = Math.max(worst, dist(b.p, arcAt(path, b.fly.t))); }
    assert.ok(worst < 0.01, `the ball strayed ${worst.toFixed(3)} m from the arc`);
    assert.ok(dist(b.p, path.end) < 0.2, 'it arrives where the arc ends');
  }
});

test('the aiming arc is the throw: thrown at the floor or a wall, the ball first lands where the arc ends', () => {
  const rand = seeded(12);
  let floors = 0, walls = 0;
  for (let k = 0; k < 60; k++) {
    const at = clampIn((rand() - 0.5) * 9, (rand() - 0.5) * 17, 0.5);
    // a spot on the floor, or a point up a wall (as the page aims them)
    let to;
    if (k % 2) { const [x, z] = clampIn((rand() - 0.5) * 9, (rand() - 0.5) * 17, 0.6); to = [x, PHYS.r, z]; }
    else { const Wl = WALLS[k % 8], f = 0.1 + rand() * 0.8, y = 0.45 + rand() * 2.5; to = [Wl.A[0] + (Wl.B[0] - Wl.A[0]) * f + Wl.n[0] * PHYS.r, y, Wl.A[1] + (Wl.B[1] - Wl.A[1]) * f + Wl.n[1] * PHYS.r]; }
    const from = throwFrom(at[0], at[1], to), T = lobTime(from, to), path = flightPath(from, to, T, { free: true });
    assert.ok(path.hit === 'floor' || path.hit === 'wall');
    if (path.hit === 'floor') floors++; else walls++;
    // the real toss: a loose ball from the hand; where it first touches the floor or a wall
    const W = makeBalls({ rand }), b = W.add({ id: 1, num: 4 });
    W.tossTo(b, from, to, T);
    let first = null;
    for (let i = 0; i < 600 && !first; i++) {
      const v0 = [...b.v];
      W.step(1 / 120, {});
      const floorHit = v0[1] < 0 && b.v[1] >= 0, wallHit = WALLS.some((Wl) => v0[0] * Wl.n[0] + v0[2] * Wl.n[1] < -1e-6 && b.v[0] * Wl.n[0] + b.v[2] * Wl.n[1] > 1e-6);
      if (floorHit || wallHit) first = [...b.p];
    }
    assert.ok(first, 'it lands');
    const off = dist(first, path.end);
    assert.ok(off < 0.1, `it first landed ${off.toFixed(3)} m from the arc's end (${path.hit})`);
  }
  assert.ok(floors > 10 && walls > 5, `${floors} on the floor, ${walls} on a wall`);
});

test('a held ball is up in front of the player, and every throw leaves along its arc', () => {
  for (const h of [0, 1, 2, 3, -2]) {
    const p = holdPoint(0, 0, h), fwd = p[0] * Math.sin(h) + p[2] * Math.cos(h);
    assert.ok(fwd > 0.4 && p[1] > 1.2, 'in front, up');
  }
  const rand = seeded(13);
  const G = makeRound({ set: SETS.oddeven, rand, other: { level: 1 } }), P = simPlayer({ rand, think: [0.3, 0.6], aim: [0.2, 0.4] });
  let checked = 0, tossed = 0;
  for (let t = 0; t < 90 && G.phase !== 'end'; t += 1 / 30) {
    const you = P.step(G, 1 / 30);
    // now and then a throw at the floor instead of a goal
    if (G.you.holding && G.you.aim == null && !G.you.toss && rand() < 0.05) G.tossAt([G.you.x * 0.5, PHYS.r, G.you.z * 0.5 + 1]);
    const aim = G.you.aim, toss = G.you.toss, held = G.you.holding;
    G.step(1 / 30, { eye: [you.x, 2.6, you.z + 3], sees: () => true, you });
    for (const e of G.take()) {
      if ((e.type !== 'throw' && e.type !== 'toss') || e.who !== 'you') continue;
      const b = G.balls.find((x) => x.id === e.ball), to = e.type === 'throw' ? GOALS[aim].aim : toss;
      const from = throwFrom(you.x, you.z, to), path = flightPath(from, to, lobTime(from, to), { free: e.type === 'toss' });
      assert.ok(b && held && b.id === held.id);
      // (released in this frame, it has flown the frame's last 1/30 s: on the arc there)
      assert.ok(dist(b.p, arcAt(path, 1 / 30)) < 0.03, `it left ${dist(b.p, arcAt(path, 1 / 30)).toFixed(3)} m off its arc`);
      checked++; if (e.type === 'toss') tossed++;
    }
  }
  assert.ok(checked >= 5 && tossed >= 1, `${checked} throws checked, ${tossed} at the floor`);
});

// ── WALLS 1: no ball rests inside a goal's housing (between its cheeks, nearer the wall than its front) ───────────────
test('a loose ball inside a goal\'s housing rolls back out onto the court and comes to rest where she can reach it', () => {
  const G = COURT.goal;
  // (the one rule: court.js housingAt is hands.js housed, the tap's rule)
  for (let x = -4.8; x <= 4.8; x += 0.05) for (let z = -8.76; z <= 8.76; z += 0.05) assert.equal(!!housingAt(x, z), housed([x, 0, z], GOALS, G));
  let n = 0;
  for (const g of GOALS) for (const front of [0.25, 0.3, 0.4]) for (const side of [0, 0.6, -0.6, 1.2, -1.2, 1.45, -1.45]) for (const [eye, how] of [[[0, 2.6, 0], 'in view'], [[0, 2.6, 0], 'out of view']]) for (const v0 of [0, 0.4]) {
    const W = makeBalls({ rand: seeded(3 + n) });
    const p = [g.mid[0] + g.n[0] * front + g.u[0] * side, PHYS.r, g.mid[1] + g.n[1] * front + g.u[1] * side];
    // (at rest there, or rolling slowly in toward the wall)
    const b = W.add({ id: 1, num: 3, p, v: [-g.n[0] * v0, 0, -g.n[1] * v0], mode: v0 ? 'roll' : 'rest' });
    n++;
    let t = 0;
    for (; t < 6 && !(b.mode === 'rest' && !housingAt(b.p[0], b.p[2])); t += 1 / 60) W.step(1 / 60, { eye, sees: () => how === 'in view' });
    const at = `${g.key} ${front} out, ${side} across, ${how}, ${v0} m/s in`;
    assert.equal(b.mode, 'rest', `${at}: at rest in ${t.toFixed(2)} s`);
    assert.ok(!housingAt(b.p[0], b.p[2]), `${at}: out of the housing (${b.p.map((v) => v.toFixed(2))})`);
    const fr = (b.p[0] - g.mid[0]) * g.n[0] + (b.p[2] - g.mid[1]) * g.n[1];
    assert.ok(fr < 1.6, `${at}: just out of it (${fr.toFixed(2)} m from the wall), not across the court`);
    assert.ok(t < 3, `${at}: out within 3 s (${t.toFixed(2)})`);
    // (and where she stands in front of the mouth, held 0.42 + 0.3 m from the wall by its cheeks, it is in her reach)
    if (Math.abs(side) <= G.w / 2) assert.ok(Math.hypot(fr - (G.out + 0.3), 0) < ROUND.reach, `${at}: in her reach from the mouth (${fr.toFixed(2)})`);
  }
  assert.equal(n, 4 * 3 * 7 * 2 * 2);
});

test('in 100 whole rounds no ball comes to rest inside a goal\'s housing', () => {
  // (sim.js's stand-in player and its camera behind them, as playRound; before WALLS 1 these very rounds left 23 balls
  // lying in a housing, in 21 of them, 281 s in all; MATHBALL_3.md counted 22 in 21)
  const rand = seeded(5), dt = 1 / 30;
  let restIn = 0, secs = 0, rounds = 0;
  for (let r = 0; r < 100; r++) {
    const G = makeRound({ set: LADDER[r % LADDER.length], rand, other: { level: 1 + (r % 3) } }), P = simPlayer({ rand });
    const seen = new Set();
    for (let t = 0; t < 200 && G.phase !== 'end'; t += dt) {
      const S = P.S, eye = [S.x - Math.sin(S.heading) * 3, 2.6, S.z - Math.cos(S.heading) * 3];
      const sees = (b) => { const dx = b.p[0] - eye[0], dz = b.p[2] - eye[2]; return (dx * Math.sin(S.heading) + dz * Math.cos(S.heading)) / (Math.hypot(dx, dz) || 1) > 0.55; };
      const you = P.step(G, dt); G.step(dt, { eye, sees, you }); G.take();
      for (const b of G.balls) if ((b.mode === 'rest' || b.mode === 'turn') && housingAt(b.p[0], b.p[2])) { seen.add(b); secs += dt; }
    }
    restIn += seen.size; if (seen.size) rounds++;
  }
  assert.equal(restIn, 0, `${restIn} balls in ${rounds} rounds rested in a housing, ${secs.toFixed(0)} s in all`);
});
