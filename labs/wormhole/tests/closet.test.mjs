// What the closet promises (node --test labs/wormhole/tests/*.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { building } from '../building.js';
const room = building().rooms.find((r) => r.id === 'closet').pieces;

test('a cleaner\'s and safety cupboard: the mop, the bottles, coats and hats, a first-aid box, a torch', () => {
  for (const k of ['closetMop', 'closetShelf', 'closetHooks', 'closetAid', 'closetTorch', 'closetTools', 'closetSign']) assert.equal(room.filter((p) => p.piece === k).length, 1, k);
});
test('the torch\'s little light is the kit\'s own glow, so it goes out with the power', () => {
  const src = readFileSync(new URL('../rooms/closet.js', import.meta.url), 'utf8'), at = src.indexOf('function torch('), torch = src.slice(at, src.indexOf('\n}', at)); assert.ok(at > 0); assert.match(torch, /p\.glowSlab\('green'/); assert.ok(!/emissive|MeshBasic/.test(src));
});
