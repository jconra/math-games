// THE ANIMALS' NUMBERS MOVED OUT FOR SHARING (Pi Nebula's planets read them too: its hens, sheep and cows): the town's
// chickens' (src/chickenways.js, from src/townlife.js), the pasture animals' (src/pastureways.js, from src/farm.js's
// wanderer, the sheep pasture's flock in src/missions/sheep.js and the paddock's cows in src/farm.js). Frozen here as
// they were before they moved, and the game's own code reads them from there, so Mathwood's animals are as they were.
// (The deer's, src/deerways.js, are frozen by pi-nebula/tests/herds.test.mjs.)
//   node --test mathwood-valley/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHICKEN } from '../src/chickenways.js';
import { WANDER, SHEEP_FLOCK, FLEECE, PADDOCK } from '../src/pastureways.js';

const src = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('the chickens read the very numbers they read before (src/chickenways.js)', () => {
  assert.deepEqual(CHICKEN, {
    count: 12, most: 16, kinds: ['white', 'white', 'gold', 'gold', 'gold', 'black'], size: [0.88, 1.08], stride: { Walk: 0.235, Run: 0.906 },
    walk: [0.2, 0.34], run: [1.7, 2.4], runFrom: 0.75, roam: 6, scare: { foot: 3, horse: 5.5, dog: 3.6, wagon: 2.5 }, panic: 2.2, calm: [1.0, 1.8],
    ruffleAt: 1.8, settle: [1.2, 2.6], blob: 0.27, blobFar: 60, shadowNear: 15, turn: { walk: 5, run: 10 }, near: 35, far: 80, gone: 150,
  });
  // (the town's flock and the homestead's hens: the same table, and the same loader and maker, now in src/actors/chickens.js)
  const life = src('townlife.js');
  assert.match(life, /import \{ CHICKEN \} from '\.\/chickenways\.js';/);
  assert.match(life, /import \{ loadChickens, makeChicken \} from '\.\/actors\/chickens\.js';/);
  assert.match(life, /export \{ CHICKEN, loadChickens, makeChicken \};/);
  assert.doesNotMatch(life, /export const CHICKEN|function loadChickens|function makeChicken/);
  assert.match(src('homestead.js'), /import \{ preloadChickens, makeChicken, CHICKEN \} from '\.\/townlife\.js';/);
  // (the maker as it was: Idle from the start, a random way into it so a flock doesn't move in step)
  assert.match(src('actors/chickens.js'), /ch\.play\('Idle', 0\); mixer\.update\(Math\.random\(\) \* 3\);/);
});

test('the sheep and the cows read the very numbers they read before (src/pastureways.js)', () => {
  assert.deepEqual(WANDER, { step: [2, 7], tries: 8, retry: 2, turn: 2.5, wide: 1.2, slow: 0.4, there: 0.3, bump: 0.6, fade: 0.35 });
  assert.deepEqual(SHEEP_FLOCK, { size: 6, apart: 3.2, rest: [3, 10] });
  assert.deepEqual(FLEECE, [[1.2, 1.18, 1.12], [1.14, 1.1, 1.0], [1.22, 1.2, 1.16], [1.1, 1.06, 0.98], [1.18, 1.15, 1.06], [1.16, 1.14, 1.1]]);
  assert.deepEqual(PADDOCK, { rest: [5, 14], room: 3 });
  // (the wanderer reads them where it had its own numbers: a spot 2 to 7 m off, 8 tries, then 2 s; turning 2.5 of the way
  // a second; slowed to 0.4 facing more than 1.2 rad off; there within 0.3 m; short of another within 0.6 of its room)
  const farm = src('farm.js');
  for (const re of [/for \(let k = 0; k < WANDER\.tries; k\+\+\)/, /d = WANDER\.step\[0\] \+ Math\.random\(\) \* \(WANDER\.step\[1\] - WANDER\.step\[0\]\)/,
    /if \(!w\.goal\) w\.t = WANDER\.retry;/, /turn \* Math\.min\(1, WANDER\.turn \* dt\)/, /Math\.abs\(turn\) > WANDER\.wide \? WANDER\.slow : 1/,
    /dn < w\.room \* WANDER\.bump/, /if \(d < WANDER\.there \|\| bump/, /wanderer\(a, pad, \{ rest: PADDOCK\.rest, walk: 0\.6, others: herd, room: PADDOCK\.room \}\)/]) assert.match(farm, re);
  assert.doesNotMatch(farm, /2 \+ Math\.random\(\) \* 5|Math\.min\(1, 2\.5 \* dt\)|rest: \[5, 14\]/);
  const sheep = src('missions/sheep.js');
  assert.match(sheep, /rest: SHEEP_FLOCK\.rest,/);
  assert.match(sheep, /for \(let i = 0; i < SHEEP_FLOCK\.size; i\+\+\)/);
  assert.match(sheep, /< SHEEP_FLOCK\.apart\)\); k\+\+\) p = area\.random\(\);/);
  assert.match(sheep, /a\.mesh\.material\.color\.setRGB\(\.\.\.FLEECE\[i % FLEECE\.length\]\);/);
  assert.doesNotMatch(sheep, /const FLEECE =/);
});
