// ECOSYSTEM RT28: a land animal in a lake is drawn in the water with its back out of it, also while it rests.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../island.js', import.meta.url), 'utf8');
const cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); assert.ok(a > 0 && b > a, from); return src.slice(a, b); };
const code = cut('const FLOAT', '// THE GROUND UNDER A POINT'), lying = src.match(/pose: (fly \|\| shore .*?) \};/)[1];
// (a pool two metres deep, its surface at 10, over the whole of a small land)
const pool = (bed) => ({ n: 8, world: 80, cell: 10, sea: 0, water: new Float32Array(64).fill(10), heightAt: () => bed });
const run = (bed, state, hip, marks20 = 0) => new Function('L', 'state', 'hip', 'marks20', `${code}; const x = 0, z = 0, fly = false, shore = 0, model = 'm', SWIMMERS = new Set(), feet = standAt(x, z, hip); return { feet, pose: ${lying} };`)(pool(bed), state, hip, marks20);
test('in deep water an animal floats with its hips above the surface, in shallow water it stands on the bed', () => {
  assert.ok(run(8, 1, 1).feet + 1 > 10); assert.ok(run(8, 1, 1).feet < 10); assert.equal(run(9.8, 1, 1).feet, 9.8);
});
test('an animal resting in water deeper than its lying body stays on its feet; in a puddle or awake it does as it did', () => {
  assert.equal(run(8, 5, 1).pose, 0); assert.equal(run(9.8, 5, 1).pose, 5); assert.equal(run(8, 1, 1).pose, 1);
});
test('ECOSYSTEM RT29: one lying low (the run\'s mark 2048) lies down as one that rests does, and stays on its feet in water deeper than its lying body', () => {
  assert.equal(run(9.8, 0, 1, 2048).pose, 5); assert.equal(run(8, 0, 1, 2048).pose, 0); assert.equal(run(9.8, 0, 1).pose, 0); assert.equal(run(9.8, 6, 1, 1 | 8).pose, 6);
});
