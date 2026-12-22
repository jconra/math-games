// HOW FAST A PET GOES, AND ITS FILES' VERSIONS (PETS 2): a dog going somewhere trots briskly, quicker than its walk and
// within what its Run clip's legs can be played at; a cat strolls and now and then dashes; each pet's file is asked for
// with its version in its address (kinds.js petFile), so a changed model is never served stale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PETS, PET, sizeOf, MODEL_VERSION, petFile } from '../src/pets/kinds.js';
import { MODELS } from '../src/pets/models.js';
import { paceOf, briskOf, dashOf, GOING } from '../src/pets/petlife.js';

const at = (p) => { const M = MODELS[p.id], s = sizeOf(p.id, M); return { M, s, run: M.clips.Run[1] * s, walk: paceOf(p.kind, M.clips, s) }; };

test('a dog going somewhere trots: well over its walk, its long-stepped Run clip played at its own speed (PETS 3)', () => {
  for (const p of PETS.filter((q) => q.kind === 'dog')) {
    const { M, s, run, walk } = at(p), b = briskOf(p.shoulder, M.clips, s);
    assert.ok(b > walk * 1.6, p.id + ': brisk ' + b.toFixed(2) + ' against its walk ' + walk.toFixed(2));
    assert.ok(Math.abs(b - run * GOING.trot) < 1e-9 && GOING.trot >= 0.9 && GOING.trot <= 1.1, p.id + ': its Run clip played at ' + (b / run).toFixed(2));
    assert.ok(b > 0.8 && b < 2.2, p.id + ' trots at ' + b.toFixed(2) + ' m/s');
  }
  // (a big dog's long legs carry it faster than a Chihuahua's)
  const b = (id) => { const p = PET[id], M = MODELS[id]; return briskOf(p.shoulder, M.clips, sizeOf(id, M)); };
  assert.ok(b('Rottweiler') > b('Chihuahua') * 1.5);
});

test('a cat strolls (unhurried, on real steps), and its dash is its trot sped up a little, under its bound (PETS 3)', () => {
  for (const p of PETS.filter((q) => q.kind === 'cat')) {
    const { M, s, run, walk } = at(p), d = dashOf(M.clips, s);
    assert.ok(walk > 0.35 && walk < 0.55, p.id + ': strolls at ' + walk.toFixed(2) + ' m/s (a real cat walks 0.5 to 1)');
    assert.ok(walk < M.clips.Walk[1] * s, p.id + ': its long-stepped walk played slower than its own pace: unhurried');
    assert.ok(d > walk * 2.5 && d > run, p.id + ': dash ' + d.toFixed(2) + ' against its stroll ' + walk.toFixed(2));
    assert.ok(d / run <= 1.3, p.id + ': Run clip at ' + (d / run).toFixed(2) + ' (its trot only a little quicker)');
  }
  assert.ok(GOING.dashTo[0] >= 3 && GOING.dashTo[1] > GOING.dashTo[0]);
});

test('each pet\'s file has its version in its address; the game and the Pets Lab both ask through petFile', () => {
  for (const p of PETS) {
    const v = MODEL_VERSION[p.id] || 1, f = petFile(p.id);
    assert.equal(f, p.id + '.glb' + (v > 1 ? '?v=' + v : ''));
  }
  assert.ok(readFileSync(new URL('../src/pets/pets.js', import.meta.url), 'utf8').includes('base + petFile(id)'));
  assert.ok(readFileSync(new URL('../labs/pets/main.js', import.meta.url), 'utf8').includes("'../../assets/pets/' + petFile(id)"));
});

// (the picture inside a packed .glb: its JPEG's size and its squeeze, from the quantising table)
function coatOf(file) {
  const b = readFileSync(file), jl = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + jl).toString()), bin0 = 20 + jl + 8;
  const bv = J.bufferViews[J.images[0].bufferView], j = b.subarray(bin0 + (bv.byteOffset || 0), bin0 + (bv.byteOffset || 0) + bv.byteLength);
  let w = 0, h = 0, q = 0;
  for (let i = 2; i < j.length - 9;) {
    if (j[i] !== 0xff) { i++; continue; }
    const m = j[i + 1], len = j.readUInt16BE(i + 2);
    if (m === 0xdb && !q) { let s = 0; for (let k = 0; k < 64; k++) s += j[i + 5 + k]; q = s / 64; }
    if (m === 0xc0 || m === 0xc2) { h = j.readUInt16BE(i + 5); w = j.readUInt16BE(i + 7); }
    if (m === 0xda) break;
    i += 2 + len;
  }
  return { w, h, q };
}

test('the mended coats (PETS 2): 1024 square, squeezed more gently than before, and each such file\'s version moved', () => {
  let mended = 0;
  for (const p of PETS) {
    const c = coatOf(new URL('../assets/pets/' + p.id + '.glb', import.meta.url));
    assert.equal(c.w, 1024, p.id); assert.equal(c.h, 1024, p.id);
    const gentle = c.q < 23;      // (JPEG quality 85: the luma table averages 17; the old 75: 29)
    // (every file then moved on once more by PETS ANIM 1, for its new clips, and by PETS 3, for its long steps: a mended
    // one is at 4, the rest at 3)
    // (PETS 9 moved on once more every file but the Scottish Terrier's, Corgi's, Beagle's and Rottweiler's: a mended one is
    // then at 5, an unmended one at 4 or still 3)
    const p9 = ['ScottishTerrier', 'Corgi', 'Beagle', 'Rottweiler'].includes(p.id) ? 0 : 1;
    // (and PETS 10, for the front legs' skin weights, every file but five)
    const p10 = ['ScottishTerrier', 'Chihuahua', 'BostonTerrier', 'BorderCollie', 'GermanShepherd'].includes(p.id) ? 0 : 1;
    assert.equal(gentle, (MODEL_VERSION[p.id] || 1) - p9 - p10 >= 4, p.id + ': a changed picture has its version moved (table ' + c.q.toFixed(1) + ')');
    mended += gentle;
  }
  // (all 12 cats, and the one dog whose line showed: the Husky)
  assert.equal(mended, 13);
  // (PETS ANIM 1 and PETS 3 moved every file on one more each: the mended ones to 4)
  for (const p of PETS) if (p.kind === 'cat') assert.equal(MODEL_VERSION[p.id], 6, p.id);
  assert.equal(MODEL_VERSION.Husky, 6);
});

test('every pet walking at its own pace is walking to the driver (a Chihuahua\'s slow walk was below the dinosaurs\' STILL)', async () => {
  const { STILL } = await import('../src/pets/driver.js');
  const { driveV } = await import('../src/pets/petlife.js');
  for (const p of PETS) {
    const { M, s, walk } = at(p);
    assert.ok(driveV(p.kind, M.clips, s, walk, STILL) >= STILL, p.id + ' walking at ' + walk.toFixed(2) + ' m/s');
    assert.equal(driveV(p.kind, M.clips, s, 0.02, STILL), 0, p.id + ' drifting to a stop stands');
    assert.ok(Math.abs(driveV(p.kind, M.clips, s, 0.5, STILL) - 0.5) < 1e-9);
  }
  // (the case this was for, a Chihuahua walking slower than STILL, is gone with the long steps: PETS 3)
  assert.ok(walkOf('Chihuahua') > STILL);
});
const walkOf = (id) => { const M = MODELS[id]; return paceOf(PET[id].kind, M.clips, sizeOf(id, M)); };
