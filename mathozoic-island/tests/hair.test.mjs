// The colour of the hair on the crew kit's own heads: node --test mathozoic-island/tests/hair.test.mjs
// Brows and beard are dyed only for a page that asks (lib.faceHair) and a person whose colours say so: Pi Nebula's crew, drawn by the same kit, stay as they were
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs'; import { there, ask, world } from './weaponsworld.mjs';
const skip = there ? false : 'three.js not found (set THREE_DIR): NOT checked', CREW = new URL('../../pi-nebula/assets/crew/', import.meta.url);
const kit = async () => { await world({ inv: [] }); const K = await ask('pi-nebula/kit/crew.js'), R = await ask('mathozoic-island/src/cast.js'); return { K, R }; }, skinOf = (c) => [].concat(c.meshes.head.material).find((m) => 'CREW_SKIN' in (m.defines || {}));

test('a page that does not ask has no dyed brows, whatever the colours say; one that asks has them, on every head', { skip }, async () => {
  const { K, R } = await kit(), plain = await K.loadCrew(); assert.ok(!plain.faceHair, 'the kit asks for it by itself');
  const a = await K.makeCrew(plain, R.recipeOf('sam', { tint: 6 })); assert.ok(skinOf(a), 'no skin on the head: nothing is checked here'); assert.ok(!('CREW_FACEHAIR' in skinOf(a).defines), 'a page that never asked has its heads drawn another way');
  const lib = await K.loadCrew(); lib.faceHair = true; try { const b = await K.makeCrew(lib, R.recipeOf('sam', { tint: 6 })), u = skinOf(b).userData.crew; assert.ok('CREW_FACEHAIR' in skinOf(b).defines, 'he asked, and the brows are not dyed'); assert.ok(u.crBrows.value > 0, 'a colour picked, and the brows keep their own');
    const own = await K.makeCrew(lib, R.recipeOf('sam', {})); assert.equal(skinOf(own).userData.crew.crBrows.value, 0, 'nothing picked, and the brows are dyed'); } finally { lib.faceHair = false; } });

test('every head somebody may have has its picture of brows and beard, and the picture is there', () => {
  const J = JSON.parse(readFileSync(new URL('crew.json', CREW))), all = []; (function walk(o) { if (o && typeof o === 'object') { if (typeof o.faceHair === 'string') all.push(o); Object.values(o).forEach(walk); } })(J); assert.ok(all.length >= 9, 'only ' + all.length + ' heads'); for (const h of all) assert.ok(existsSync(new URL(h.faceHair, CREW)), h.faceHair + ' is not there'); });
