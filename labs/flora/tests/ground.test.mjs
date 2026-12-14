// FLORA GROUND: a second page for the picture atlas (the first had filled), then the last conifers (bristlecone pine,
// monkey puzzle, yew), three grasses and reeds (pampas grass, blue fescue, papyrus) and four ground covers (moss, clover,
// ivy on the ground, mushrooms).
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CELLS, CELL_NAMES, PAGE_ONE_LAST, packCells } from '../lib/cells.js';
import { cellsOf } from '../lib/grow.js';
import { RECIPE } from '../lib/recipes.js';

const last = CELL_NAMES.indexOf(PAGE_ONE_LAST), pageOne = CELL_NAMES.slice(0, last + 1), later = CELL_NAMES.slice(last + 1);

test('the atlas\'s first page: every picture up to PAGE_ONE_LAST, where it was when the page filled', () => {
  const all = packCells(), alone = packCells(pageOne);
  assert.equal(alone.next, null);
  assert.deepEqual([all.width, all.height], [alone.width, alone.height]);
  assert.deepEqual(all.names, alone.names);
  for (const n of pageOne) { assert.deepEqual(all.px[n], alone.px[n], n); assert.deepEqual(all.uv[n], alone.uv[n], n); }
  // (and at half size, as a phone has it)
  const half = packCells(undefined, 0.5), halfAlone = packCells(pageOne, 0.5); for (const n of pageOne) assert.deepEqual(half.px[n], halfAlone.px[n], n);
});

test('the second page: the later pictures, their corners u + 1; a few plants still get one page', () => {
  const all = packCells();
  if (later.length) {
    assert.ok(all.next, 'the whole library needs a second page');
    assert.deepEqual([...all.next.names].sort(), [...later].sort());
    for (const n of later) { const q = all.uv[n]; assert.ok(q[0] > 1 && q[2] < 2 && q[1] > 0 && q[3] < 1, n + ' ' + q); assert.ok(!all.px[n], n + ' is not on page one'); }
    const boxes = all.next.names.map((n) => all.next.px[n]);
    for (const b of boxes) { assert.equal(b.x % 64, 0); assert.equal(b.y % 64, 0); assert.ok(b.x + b.w <= all.next.width && b.y + b.h <= all.next.height); }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, all.next.names[i] + ' over ' + all.next.names[j]); }
  } else assert.equal(all.next, null);
  // a game's few plants, old pictures and new together: one page, every corner from 0 to 1
  const few = packCells(['oak', 'tuftTall', ...later.slice(0, 3)]);
  assert.equal(few.next, null);
  for (const n of Object.keys(few.uv)) for (const v of few.uv[n]) assert.ok(v > 0 && v < 1, n);
  for (const id of Object.keys(RECIPE)) for (const c of cellsOf(RECIPE[id])) assert.ok(CELLS[c], id + ' uses ' + c);
});
