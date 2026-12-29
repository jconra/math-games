// DINO SOUND 4: the drawn turn (turn.js), checked without a browser:
//   nice -n 10 node --test labs/dino/tests/turn.test.mjs
// The duck-bill of DINO SOUND 3's film: the run held its heading at 124 degrees, but as a number it had wound up to 278.63
// radians (44 turns), and the page, easing toward it with a wrap that is wrong below -3 pi, spun the drawn body round 36 times
// in 10 seconds. The drawn body must take the short way, and never turn faster than the animal can.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { wrap, turnStep, mostTurn, TURN_FLEE } from '../turn.js';
import { turnRate, tableWith } from '../../ecosystem-rt/costs.js?v=38';

const T = tableWith(), F = 1 / 30;
const spun = (path) => { let s = 0; for (let i = 1; i < path.length; i++) s += Math.abs(wrap(path[i] - path[i - 1])); return s; };

test('wrap brings any angle, however wound up, into one turn and keeps its way', () => {
  for (const x of [0, 1, -1, Math.PI - 1e-9, -Math.PI + 1e-9, 10, -10, 278.63, -278.63, 1e4, -1e4]) {
    const w = wrap(x);
    assert.ok(w >= -Math.PI && w < Math.PI, x + ' -> ' + w);
    assert.ok(Math.abs(Math.sin(w) - Math.sin(x)) < 1e-6 && Math.abs(Math.cos(w) - Math.cos(x)) < 1e-6, x + ' points another way as ' + w);
  }
});

test('the duck-bill of the film: its heading steady in the run, the drawn body turns less than half round, never round and round', () => {
  // (the numbers logged frame by frame on that build: rigs/dino-sound-4/spin/ds342.json, frame 0)
  const kg = 3954, want = Math.PI / 2 - 278.63, start = Math.PI / 2 - 3.01, most = mostTurn(kg, T);
  const path = [start]; let y = start;
  for (let i = 0; i < 300; i++) { y = turnStep(y, want, F, F, most); path.push(y); }
  assert.ok(spun(path) <= Math.PI + 1e-9, 'it turned ' + spun(path).toFixed(2) + ' radians');
  assert.ok(Math.abs(wrap(y - want)) < 0.01, 'it ends facing the run\'s way');
  // (and the old wrap, kept here only to show what it did: dozens of turns)
  let o = start; const old = [o];
  for (let i = 0; i < 300; i++) { o = o + (((want - o + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, F * 4); old.push(o); }
  assert.ok(spun(old) > 30 * 2 * Math.PI, 'the old way spun ' + (spun(old) / 2 / Math.PI).toFixed(1) + ' turns');
});

test('never faster than the animal can turn, however the run\'s heading jumps', () => {
  for (const kg of [3, 40, 400, 4000, 40000]) {
    const most = mostTurn(kg, T); let y = 0, rnd = 12345;
    const r = () => { rnd = (rnd * 1103515245 + 12345) % 2147483648; return rnd / 2147483648; };
    let want = 0;
    for (let i = 0; i < 3000; i++) {
      if (i % 15 === 0) want = (r() - 0.5) * 2000;   // (a heading wound up to hundreds of turns, and turning about at once)
      const runDt = i % 7 === 0 ? 0 : F * (1 + 9 * (i % 3 === 0));   // (paused now and then; 1x and 10x)
      const y2 = turnStep(y, want, F, runDt, most);
      assert.ok(Math.abs(wrap(y2 - y)) <= most * runDt + 1e-9, kg + ' kg turned ' + wrap(y2 - y) + ' in ' + runDt + ' s, most ' + most);
      y = y2;
    }
  }
});

test('paused it holds; after a skip it faces the run\'s way at once', () => {
  assert.equal(turnStep(0.5, -2, F, 0, 1), 0.5);
  assert.ok(Math.abs(turnStep(0.5, -2 + 40 * Math.PI, F, Infinity, 1) - -2) < 1e-9);
  assert.ok(Math.abs(turnStep(0.5, -2, F, 600, 1) - -2) < 1e-9);
});

test('how fast each turns is the run\'s own turning rate, at its quickest (fleeing); the smaller the quicker', () => {
  const g = new Float32Array(64);
  for (const kg of [5, 300, 4000]) assert.ok(Math.abs(mostTurn(kg, T) - TURN_FLEE * turnRate(kg, g, T)) < 1e-12);
  assert.ok(mostTurn(20, T) > mostTurn(4000, T));
  // (a 4-tonne duck-bill: about 50 degrees a second at the most)
  const d = mostTurn(4000, T) * 180 / Math.PI; assert.ok(d > 40 && d < 65, d);
});

test('the page draws every land animal\'s turn with turnStep, and the old wrap is gone', () => {
  const src = fs.readFileSync(new URL('../island.js', import.meta.url), 'utf8');
  assert.ok(/turnStep\(yaw0, want, dt, runDt, a\.led \? 8 [^\n]*? : mostTurn\(a\.kg, T\)\)/.test(src), 'every animal at its own rate, but a baby led by the page');
  assert.ok(!/% \(Math\.PI \* 2\)\) - Math\.PI/.test(src), 'the old wrap is still in island.js');
});
