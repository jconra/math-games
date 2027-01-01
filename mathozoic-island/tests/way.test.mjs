// The order of the way on the Build page, and what is bright there: plain sums (src/way.js): node --test mathozoic-island/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WAY, met, ready, waits, inOrder, whence } from '../src/way.js?v=8';
import { BUILDINGS, LAB } from '../src/rules_things.js?v=11';
import { widthOf } from '../../labs/holo-ui/type.js?v=4';

const KINDS = Object.entries(BUILDINGS).map(([id, K]) => ({ id, ...K })), at = (had, ...stands) => { const S = (id) => stands.includes(id) || !!LAB[id], got = met(new Set(had), S); return { S, got, bright: KINDS.filter((K) => ready(K, got, S)).map((K) => K.id).sort(), list: inOrder(KINDS, got, S).map((K) => K.id) }; };

test('every building has its one place in the order of the way', () => assert.deepEqual([...WAY].sort(), Object.keys(BUILDINGS).sort()));
test('with nothing in your hands only the crate is bright, and it stands first', () => { const q = at([]); assert.deepEqual(q.bright, ['crate']); assert.equal(q.list[0], 'crate'); });
// (2026-12-27: solar panel, sonic turret and robot miner were as bright as the crate before the first tree was cut down, and the simple crank was dim)
test('after the first tree, stones and a rope: crate, bench, trough and fire, in that order, and nothing of metal', () => { const q = at(['axe', 'wood', 'stone', 'rope']); assert.deepEqual(q.list.slice(0, 4), ['crate', 'bench', 'trough', 'fire']); assert.equal(q.bright.length, 4); });
test('what can be made of what you have had counts as well, where it is made', () => { assert.ok(!at(['wood', 'vine']).got.has('board')); const q = at(['wood', 'vine'], 'bench'); assert.ok(q.got.has('board') && q.got.has('rope')); assert.ok(q.bright.includes('crank')); assert.ok(!q.bright.includes('smelter')); assert.ok(at(['wood', 'ore'], 'smelter').got.has('iron')); });
test('with everything met and standing all of it is bright, in the order of the way', () => { const had = Object.values(BUILDINGS).flatMap((K) => Object.keys(K.of)), q = at(had, ...Object.keys(BUILDINGS)); assert.deepEqual(q.list, WAY); assert.equal(q.bright.length, WAY.length); });
test('a dim one says what it waits for, in words that fit its line', () => { const q = at([]); for (const K of KINDS.filter((k) => !k.made) /* (what the fabricator makes is not there before it is made) */) { const t = waits(K, q.got, q.S); if (K.id === 'crate') assert.equal(t, null); else { assert.ok(t && !/undefined/.test(t), K.id); assert.ok(widthOf(t, 8.5) <= 232, t); } for (const id of Object.keys(K.of)) assert.ok(!/undefined/.test(whence(id)), id); } assert.equal(whence('iron'), 'Iron bars come from the smelter'); });
