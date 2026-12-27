// The loading's long sums done by workers (ahead.js, aheadworker.js): the same as the page's own, and never missed when there is no worker. No page.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import path from 'node:path';
import { crackArt } from '../../../shared/fire/cracks.js?v=1';
import { makeAhead, lanesFor, LAND, NEEDS_LAND } from '../ahead.js?v=1';
import { loadLand } from '../../ecosystem-rt/island.js?v=34';
import { plantJungle, handed, KINDS } from '../jungle.js?v=10';
import { inClearing, LANDING } from '../clearing.js?v=2';
const HERE = path.dirname(fileURLToPath(import.meta.url)), L0 = await loadLand('dino-island-seed7', path.join(HERE, '../../ecosystem-rt/lands')), L = inClearing(L0, { ...LANDING[0], r: 12.5 });
const tick = () => new Promise((go) => setTimeout(go, 1));
// a stand-in for a worker: `how(message)` -> what it answers, or null for one that falls over
const rig = (how) => { const made = []; return { made, start: () => { const w = { got: [], postMessage(m) { w.got.push(m); setTimeout(() => { const out = how(m, w); if (out === null) w.onerror({}); else if (out) w.onmessage({ data: { id: m.id, ...out } }); }, 0); }, terminate() { w.gone = true; } }; made.push(w); return w; } }; };

test('a planting handed over by a worker is the very planting the page would have made', () => {
  for (const how of [{ step: 1, more: 1, gather: true, loose: true }, { step: 2, more: 0, gather: true, loose: false }]) {
    const A = plantJungle(L, how), B = plantJungle(L, { ...how, had: structuredClone(handed(plantJungle(L, how))) });
    for (const k of KINDS) { assert.deepEqual(B[k], A[k]); assert.deepEqual(B.from[k], A.from[k]); } assert.deepEqual([B.stats, B.near, B.wood, B.gather], [A.stats, A.near, A.wood, A.gather]); assert.equal(!!B.loose, how.loose); if (!how.loose) continue;
    for (const k of ['kind', 'wet', 'bank', 'cover']) assert.deepEqual(B.loose[k], A.loose[k]);
    let under = 0; for (let i = 0; i < 4000; i++) { const x = (i * 37.7) % 3000 - 1500, z = (i * 91.3) % 3000 - 1500, a = A.loose.hidden(x, z); under += a; assert.equal(B.loose.hidden(x, z), a); assert.equal(B.loose.leafy(x, z), A.loose.leafy(x, z)); } assert.ok(under > 50, 'there is something under leaves: ' + under);
  }
});
test('each thing asked for comes back to whoever asked, and only the first workers are asked for what needs the land', async () => {
  const R = rig((m) => ({ out: m.job + m.what.n })), A = makeAhead({ lanes: 4, land: { name: 'x' }, start: R.start }), jobs = [['jungle', 0], ['bark', 1], ['top', 2], ['grow', 3], ['bed', 4], ['grow', 5], ['grow', 6]];
  assert.deepEqual(await Promise.all(jobs.map(([j, n]) => A.ask(j, { n }))), jobs.map(([j, n]) => j + n)); assert.deepEqual(A.missed, []);
  R.made.forEach((w, i) => { for (const m of w.got) { if (NEEDS_LAND.has(m.job)) { assert.ok(i < LAND); assert.deepEqual(m.what.land, { name: 'x' }); } else assert.equal(m.what.land, undefined); } });
});
test('a sum that fails, a worker that falls over, or none at all: nothing is waited for, the page makes it', async () => {
  let A = makeAhead({ lanes: 2, start: rig((m) => (m.job === 'bark' ? { trouble: 'no canvas' } : { out: 1 })).start }); assert.deepEqual(await Promise.all([A.ask('bark'), A.ask('atlas')]), [null, 1]);
  A = makeAhead({ lanes: 3, start: rig(() => null).start }); assert.deepEqual(await Promise.all(['jungle', 'bark', 'grow', 'top', 'grow', 'grow', 'grow'].map((j) => A.ask(j))), Array(7).fill(null)); assert.equal(await A.ask('bark'), null); assert.equal(A.lanes, 0);
  A = makeAhead({ lanes: 2, start: () => { throw new Error('no workers here'); } }); assert.equal(await A.ask('jungle'), null);
  // (one that cannot take what it is handed: a recipe with a function in it)
  const w = { postMessage() { throw new Error('could not be cloned'); }, terminate() {} }; A = makeAhead({ lanes: 1, start: () => w }); assert.deepEqual(await Promise.all([A.ask('grow'), A.ask('grow')]), [null, null]);
  // (let go of while it works)
  A = makeAhead({ lanes: 1, start: rig(() => undefined).start }); const p = Promise.all([A.ask('bark'), A.ask('grow')]); await tick(); A.done(); assert.deepEqual(await p, [null, null]); assert.equal(await A.ask('bark'), null);
});
test('two processors are left for the page and the graphics card, and there is always one worker', () => { assert.deepEqual([1, 2, 3, 4, 6, 8, 16, undefined].map((c) => lanesFor(c)), [1, 1, 1, 2, 4, 4, 4, 2]); assert.equal(lanesFor(8, 'potato'), 2); });
test('the picture every fire is drawn with is painted by the same sum in a worker and on the page', () => {
  const a = crackArt(), sum = (d) => d.reduce((s, v) => (Math.imul(s, 31) + v) >>> 0, 7); assert.equal(a.length, 256 * 256 * 4); assert.equal(sum(a), sum(crackArt())); assert.ok(new Set(a).size > 200);
  assert.match(fs.readFileSync(path.join(HERE, '../../../shared/fire/fire.js'), 'utf8'), /d = painted \|\| crackArt\(\)/);
});
test('what the worker loads holds no three.js (a worker has no import map), and every job asked for is there', () => {
  const seen = new Set(), walk = (f) => { if (seen.has(f)) return; seen.add(f); const s = fs.readFileSync(f, 'utf8'); for (const m of s.matchAll(/(?:^|\n)\s*(?:import|export)[^'"\n;]*?from\s*'([^']+)'|import\('([^']+)'\)/g)) { const q = m[1] || m[2]; if (q.startsWith('node:')) continue; assert.ok(q.startsWith('.'), q + ' in ' + f); walk(path.join(path.dirname(f), q.split('?')[0])); } }; walk(path.join(HERE, '../aheadworker.js')); assert.ok(seen.size > 15);
  const jobs = [...fs.readFileSync(path.join(HERE, '../aheadworker.js'), 'utf8').matchAll(/^ {2}async (\w+)\(/gm)].map((m) => m[1]); for (const f of ['island.js', 'plants.js', 'terrain.js']) for (const m of fs.readFileSync(path.join(HERE, '..', f), 'utf8').matchAll(/away\.ask\('(\w+)'/g)) assert.ok(jobs.includes(m[1]), m[1]); for (const j of NEEDS_LAND) assert.ok(jobs.includes(j), j);
});
test('every plant the workers are asked for is one the page takes in: the two that are asked for twice (once for the stands, once for the grass) as well', () => {
  const src = fs.readFileSync(path.join(HERE, '../plants.js'), 'utf8'), one = (re) => { const m = re.exec(src); assert.ok(m, String(re)); return m[1]; };
  const grownAs = new Function('return ' + one(/const grownAs = (.*?);\n/))(), carpet = ['tuftShort', 'tuftTall', 'longGrass', 'weedBroad', 'groundFern']; for (const id of carpet) assert.ok(src.includes("'" + id + "'"), id);
  // (asked as libraryAway asks: the stands with their seeds, then the grass without)
  const asked = [...KINDS.map((k, i) => grownAs(k, 3 + i)), ...carpet.map((id) => grownAs(id, undefined))]; assert.equal(new Set(asked).size, asked.length); assert.ok(KINDS.includes('groundFern') && KINDS.includes('longGrass'));
  assert.match(src, /grown\.set\(grownAs\(id, o\.seed\), \{ o, got:/); assert.match(src, /away\?\.grown\.get\(grownAs\(id, seed\)\)/); assert.match(src, /yield came\(SAME\[k\] \|\| k, o\.seed\)/); assert.match(src, /of CARPET\) \{ yield came\(id\);/);
});
test('the models\' files are let go one by one as the animals are made, and what the workers made once the plants stand', () => {
  assert.match(fs.readFileSync(path.join(HERE, '../bodies.js'), 'utf8'), /f = files\.get\(n\); files\.delete\(n\);[^\n]*await make\(n, f\)/);
  const isle = fs.readFileSync(path.join(HERE, '../island.js'), 'utf8'), i = isle.indexOf("readyPlants(await work(makePlantSteps(), 480"); assert.ok(i > 0); assert.match(isle.slice(i, i + 200), /asides = null;/);
});
