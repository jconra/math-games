// BODIES 1 (2026-12-04): the game's maker's four researcher bodies (two lab coats, two field outfits) are outfits in the
// crew kit, made as every other outfit is (rigs/crew-rig, suits/make_configs.py), available but worn by nobody: he
// decides where they go.
//   node --test pi-nebula/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';

const url = (p) => new URL(p, import.meta.url);
const read = (p) => readFileSync(url(p), 'utf8');
const LIST = JSON.parse(read('../assets/crew/crew.json'));
const NEW = { researcherMan: 'm', researcherWoman: 'f', fieldResearcherMan: 'm', fieldResearcherWoman: 'f' };

// (a GLB's first skin: its joints' names, in order)
function joints(file) {
  const b = readFileSync(url('../assets/crew/' + file)), n = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + n).toString('utf8'));
  return J.skins[0].joints.map((i) => J.nodes[i].name);
}

test('the four researcher bodies are outfits in the crew kit, each on its skeleton, wearing the kit\'s hands', () => {
  for (const [id, sk] of Object.entries(NEW)) {
    const s = LIST.parts.suit.find((x) => x.id === id);
    assert.ok(s, id + ' listed');
    assert.equal(s.skeleton, sk, id);
    assert.equal(s.file, `suit_${id}.glb`);
    assert.ok(!s.ownHands, id + ' wears the hand parts');
    assert.ok(Number.isFinite(s.armsOut) && s.armsOutMove && ['Walk', 'Run', 'Run_Back'].every((k) => Number.isFinite(s.armsOutMove[k])), id + ' arms out');
  }
});

test('each one carries the very skeleton the other outfits of its build carry (so every head, hair and clip goes on it)', () => {
  const ref = { m: joints('suit_civilian.glb'), f: joints('suit_medic.glb') };
  assert.equal(ref.m.length, 62); assert.equal(ref.f.length, 62);
  for (const [id, sk] of Object.entries(NEW)) assert.deepEqual(joints(`suit_${id}.glb`), ref[sk], id);
});

test('nobody wears them: no recipe, look or person in the game names them', () => {
  for (const [k, r] of Object.entries(LIST.recipes)) assert.ok(!(r.suit in NEW), `recipe ${k}`);
  const files = [];
  const walk = (d) => { for (const f of readdirSync(d)) { const p = d + '/' + f; if (statSync(p).isDirectory()) walk(p); else if (/\.(js|mjs|json)$/.test(f)) files.push(p); } };
  walk(url('../src').pathname); walk(url('../world').pathname);
  for (const p of files) { const t = readFileSync(p, 'utf8'); for (const id of Object.keys(NEW)) assert.ok(!t.includes(`'${id}'`) && !t.includes(`"${id}"`), `${p} names ${id}`); }
});
