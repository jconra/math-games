// The conference room saved ready for a quick start (light/conf.room: roomfile.js, packroom.js): it opens, it is small, and it is this very room.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unpackRoom, SEAT, ZONES } from '../roomfile.js';
import { SEATS } from '../places.js';
const at = (f) => readFileSync(new URL('../light/' + f, import.meta.url)), packed = at('conf.room'), R = unpackRoom(new Uint8Array(gunzipSync(packed)));

test('it is as its light was saved: a room changed since has to be saved again (node labs/wormhole/tools/remake.mjs conf)', () => {
  const b = gunzipSync(at('conf.bake')), n = b.readUInt32LE(4), Z = JSON.parse(b.subarray(8, 8 + n)).zones; for (const z of ZONES) for (const [k, h] of Object.entries(R.head.light[z])) assert.equal(h, Z[z][k].h, `${z} ${k}`); assert.deepEqual(Object.keys(R.head.light).sort(), [...ZONES].sort());
});
test('small enough to be there at once, and whole: every corner a real place in the room, every number of a triangle one of them', () => {
  assert.ok(packed.length < 260e3, Math.round(packed.length / 1000) + ' KB'); assert.ok(R.meshes.solid && R.meshes.floor && R.meshes.glow);
  for (const [k, M] of Object.entries(R.meshes)) {
    const p = M.at.position.array; assert.equal(p.length, M.n * 3, k); let most = 0; for (const i of M.index) most = Math.max(most, i); assert.equal(most, M.n - 1, k);
    for (let i = 0; i < p.length; i += 3) assert.ok(p[i] > -6.6 && p[i] < 6.6 && p[i + 1] > -0.2 && p[i + 1] < 3.8 && p[i + 2] > -20.6 && p[i + 2] < -9, `${k} ${p[i]}, ${p[i + 1]}, ${p[i + 2]}`);
    for (const [name, A] of Object.entries(M.at)) assert.equal(A.array.length, M.n * A.s, k + ' ' + name);
  }
  const light = R.meshes.solid.at.aBake.array; assert.ok(light.reduce((a, v) => a + v, 0) / light.length > 0.02, 'it is lit'); assert.ok(R.env.rgbe.some((v) => v > 0), 'it has something to mirror');
});
test('the same room whole, for a view that leaves the seat: as new as its light, nothing left out that the seat sees, and still small', () => {
  const p = at('conf-whole.room'), A = unpackRoom(new Uint8Array(gunzipSync(p))); assert.ok(p.length < 420e3, Math.round(p.length / 1000) + ' KB'); assert.equal(A.head.whole, true); assert.deepEqual(A.head.light, R.head.light);
  for (const [k, M] of Object.entries(R.meshes)) assert.ok(A.meshes[k].index.length >= M.index.length && Object.keys(M.at).every((n) => A.meshes[k].at[n]), k); assert.ok(A.meshes.solid.index.length > 1.3 * R.meshes.solid.index.length);
});
test('it is seen from the last chair on the window side, the one that is left for you', () => {
  const s = SEATS[7].at; assert.ok(Math.hypot(s[0] - SEAT.eye[0], s[2] - SEAT.eye[2]) < 0.25 && SEAT.eye[1] - s[1] > 0.6 && SEAT.eye[1] - s[1] < 0.85);
});
