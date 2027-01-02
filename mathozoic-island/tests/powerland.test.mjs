// WHERE POWER CAN BE MADE: water wheels in the island's own rivers (riverspot.js), the sun on the panels (panels.js), and that what stands is what the table says (rules_things.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadLand } from '../../labs/ecosystem-rt/island.js';
import { waterHere } from '../../labs/dino/gather.js';
import { LANDING } from '../../labs/dino/clearing.js';
import { PICKS } from '../src/place.js';
import { sits, offers, runs } from '../src/riverspot.js';
import { POWER } from '../src/rules_power.js';
import { BUILDINGS } from '../src/rules_things.js';
import { shownHour } from '../src/scare.js';
import { dark, sunOf } from '../src/powersum.js';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../labs/ecosystem-rt/lands', import.meta.url)));
// (the water's level between the land's squares, as labs/dino/island.js waterOver has it)
const over = (x, z) => { const n = L.n, fx = (x + L.world / 2) / L.cell - 0.5, fz = (z + L.world / 2) / L.cell - 0.5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, c = j * n + i; let s = 0, k = 0; for (const [q, w] of [[(1 - u) * (1 - v), L.water[c]], [u * (1 - v), L.water[c + 1]], [(1 - u) * v, L.water[c + n]], [u * v, L.water[c + n + 1]]]) if (w === w) { s += q; k += q * w; } return Math.max(L.sea, s > 1e-6 ? k / s : -1e9); };
const ground = (x, z) => L.heightAt(x, z), land = { L, over, ground, wet: (x, z) => Math.max(0, over(x, z) - ground(x, z)), kind: (x, z) => waterHere(L, over(x, z), ground(x, z), x, z)?.kind || null }, F = { w: BUILDINGS.wheel.foot[0], d: BUILDINGS.wheel.foot[1] };

test('wherever a new game lands there is a place for a water wheel within a walk', () => { for (const n of PICKS) { const P = LANDING[n], o = offers(land, P.x, P.z, 180, { ...F, most: 6 }); assert.ok(o.length >= 3, `landing ${n}: ${o.length} places`); assert.ok(o[0].far < 130, `landing ${n}: the nearest is ${o[0].far} m off`); } });
test('every place offered is good: running water, its bed within the legs\' reach, a bank beside it, and it runs DOWN the way the wheel turns', () => {
  const P = LANDING[0], O = offers(land, P.x, P.z, 160, { ...F, most: 20 }); assert.ok(O.length > 8); let seen = 0; for (const q of O) {
    const s = sits(land, { ...q, ...F }); assert.ok(s.ok, s.say); assert.equal(land.kind(q.x, q.z), 'river'); const h = q.turn * Math.PI / 2 + s.off, dx = Math.cos(h), dz = -Math.sin(h), f = runs(land, q.x, q.z); assert.ok(dx * f.x + dz * f.z > 0.999, 'its own +x lies downstream'); assert.ok(Math.abs(s.off) < 1e-6, 'its outline goes the way of the river too'); { const A = [q.x + dx * 4, q.z + dz * 4], B = [q.x - dx * 4, q.z - dz * 4]; if (land.kind(...A) === 'river' && land.kind(...B) === 'river') { seen++; assert.ok(over(...A) <= over(...B) + 0.02, 'and that is down: ' + over(...A) + ' ' + over(...B)); } }
    assert.ok(s.level - ground(q.x, q.z) >= POWER.wheel.dips); for (const p of O) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 5); }
  assert.ok(seen > 4);
});
test('and where it cannot, it is said in words: dry land, the sea, across the stream', () => {
  const P = LANDING[0], dry = sits(land, { x: P.x, z: P.z, turn: 0, ...F }); assert.equal(dry.say, 'Needs running water'); let sea = null; for (let x = 0; x < 1990 && !sea; x += 10) if (land.kind(x, 0) === 'sea') sea = [x, 0]; assert.equal(sits(land, { x: sea[0], z: sea[1], turn: 0, ...F }).say, 'This water stands still');
  const q = offers(land, P.x, P.z, 160, { ...F, most: 12 }).find((o) => Math.abs(Math.sin(sits(land, { ...o, ...F }).off)) < 0.3); assert.equal(sits(land, { ...q, ...F, turn: q.turn + 1 }).say, 'Turn it the way the water runs'); assert.ok(sits(land, { ...q, ...F, turn: q.turn + 2 }).ok, 'the other way round it is the same wheel');
});
test('the panels\' hours: the sun is up, and no storm', () => {
  // (panels.js itself needs a page: its one sum is read out of it)
  const src = fs.readFileSync(new URL('../src/panels.js', import.meta.url), 'utf8'), line = src.match(/export const shines = (.+);\n/)[1], shines = new Function('POWER', 'return ' + line)(POWER); assert.equal(shines(12), true); assert.equal(shines(0), false); assert.equal(shines(5.9), false); assert.equal(shines(18), false); assert.equal(shines(12, { storm: true }), false); assert.equal(shines(12, { kind: 'rain' }), true);
});
test('his two models are there, light, and the crank\'s handle is a piece of its own', () => { for (const f of ['crank', 'solar']) { const b = fs.readFileSync(new URL(`../assets/built/${f}.glb`, import.meta.url)); assert.ok(b.length < 700 * 1024, f + ' ' + b.length); const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); if (f === 'crank') assert.deepEqual(j.nodes.map((n) => n.name).filter((n) => n === 'body' || n === 'handle').sort(), ['body', 'handle']); } });
test('what makes power and what uses it is the table\'s: 1, 4, 10 and 2', () => { assert.deepEqual(['crank', 'wheel', 'goodwheel', 'solar'].map((k) => BUILDINGS[k].makes), [1, 4, 10, 2]); const power = fs.readFileSync(new URL('../src/power.js', import.meta.url), 'utf8'); assert.ok(!/makes: \d/.test(power), 'no number of its own'); });
test('in a friendly game, where it is always day, the panels never go dark and no lamp glows as if it were night; in the others they rest by night', () => {
  const src = (f) => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), shines = new Function('POWER', 'return ' + src('panels.js').match(/export const shines = (.+);\n/)[1])(POWER);
  // (as island.js has it: hour is the clock, sunHour the hour the light stands at, which main.js sets by scare.js)
  const isle = (scare, hour) => { const shown = shownHour(scare, hour), fixed = shown === hour ? null : shown; return { hour, sunHour: fixed ?? hour }; }; let rests = 0;
  for (let h = 0; h < 24; h += 0.25) { const a = isle('friendly', h), b = isle('adventure', h); assert.ok(shines(sunOf(a)), `friendly, ${h} by the clock`); assert.equal(dark(sunOf(a)), 0, `friendly, ${h} by the clock`); if (!shines(sunOf(b))) rests++; } assert.ok(rests > 40 && rests < 60, String(rests));
  assert.equal(sunOf({ hour: 21 }), 21); assert.match(fs.readFileSync(new URL('../../labs/dino/island.js', import.meta.url), 'utf8'), /get sunHour\(\) \{ return fixedHour \?\? hourAt\(simNow\(\)\); \}/);
  for (const f of ['panels.js', 'spill.js', 'crank.js', 'wheels.js', 'works.js']) assert.ok(!/(?<!sunHour \?\? )isle\.hour/.test(src(f)), f + ' asks the clock where it means the light');
});
