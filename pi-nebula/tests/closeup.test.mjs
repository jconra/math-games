// PEOPLE SEEN CLOSE (2026-12-27): what the crew kit does so that a head and a coat hold up a metre from the eye. The hair's soft edge and the coats' own tones are
// drawn, so what is held here is what they stand on: the materials set up as they must be, and the coats' files as they were mended.
//   node --test pi-nebula/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from '../src/pets/meshopt_decoder.module.js';
const url = (p) => new URL(p, import.meta.url), KIT = readFileSync(url('../kit/crew.js'), 'utf8');
await MeshoptDecoder.ready;

// (a suit's points: where they are, which bones move them, and their paint's own dark and light)
function suit(id) {
  const b = readFileSync(url(`../assets/crew/suit_${id}.glb`)), l = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + l).toString()), bin = b.subarray(28 + l), P = j.meshes[0].primitives[0];
  const rd = (i) => { const x = j.bufferViews[j.accessors[i].bufferView].extensions.EXT_meshopt_compression, t = new Uint8Array(x.count * x.byteStride); MeshoptDecoder.decodeGltfBuffer(t, x.count, x.byteStride, new Uint8Array(bin.subarray(x.byteOffset, x.byteOffset + x.byteLength)), x.mode, x.filter); return t; };
  const pos = new Int16Array(rd(P.attributes.POSITION).buffer), ibm = new Float32Array(rd(j.skins[0].inverseBindMatrices).buffer), s = Math.hypot(ibm[0], ibm[1], ibm[2]), J = rd(P.attributes.JOINTS_0), W = rd(P.attributes.WEIGHTS_0), names = j.skins[0].joints.map((i) => j.nodes[i].name);
  return { n: pos.length / 4, tone: P.attributes._TONE === undefined ? null : rd(P.attributes._TONE), at: (i) => [pos[i * 4] / 32767 * s, (pos[i * 4 + 1] / 32767 + 1) * s, pos[i * 4 + 2] / 32767 * s], share: (i, re) => { let w = 0; for (let k = 0; k < 4; k++) if (re.test(names[J[i * 4 + k]])) w += W[i * 4 + k] / 255; return w; } };
}

test('hair is drawn with soft edges: three.js must not take its materials for opaque ones, and leaves the page\'s alpha whole', () => {
  const soft = KIT.match(/function softEdged\(m\) \{([\s\S]*?)\n\}/)[1]; for (const s of ['alphaToCoverage = true', 'blending = THREE.CustomBlending', 'blendSrc = THREE.OneFactor', 'blendDst = THREE.ZeroFactor', 'blendEquationAlpha = THREE.MaxEquation']) assert.ok(soft.includes(s), s);
  assert.equal((KIT.match(/softEdged\(m\)/g) || []).length, 3, 'the card hair\'s material and the mesh hair\'s, and the function itself');
});
test('the hairline is worked out round the same middle of the skull as the hair\'s fit and the paint', () => {
  const a = KIT.match(/const SKULL_GLSL = 'vec3\(([^)]*)\)'/)[1].split(',').map(Number), b = KIT.match(/export const SKULL = \[([^\]]*)\]/)[1].split(',').map(Number); assert.deepEqual(a, b);
});
test('both lab coats say how dark and how light each piece of them is, so that no white runs into the trousers at the seams', () => {
  for (const id of ['researcherMan', 'researcherWoman']) { const S = suit(id); assert.ok(S.tone, id + ' has its tones'); let dark = 0, legs = 0; for (let i = 0; i < S.n; i++) { assert.ok(S.tone[i * 4] <= S.tone[i * 4 + 1], id + ' ' + i); const [, y] = S.at(i); if (y > 0.12 && y < 0.45) { legs++; if ((S.tone[i * 4 + 1] / 255) ** 2 < 0.12) dark++; } } assert.ok(legs > 200 && dark / legs > 0.9, `${id}: ${dark} of ${legs} points of the lower legs held dark`); }
});
test('the women\'s lab coat moves with the chest it hangs from: no thigh over the waist, no arm at the breastbone, the tail evenly with both legs', () => {
  const S = suit('researcherWoman'); let far = 0, arms = 0, step = 0, seen = 0; const tail = [];
  for (let i = 0; i < S.n; i++) { const [x, y, z] = S.at(i); if (y > 1.13 && Math.abs(x) < 0.2) { seen++; far = Math.max(far, S.share(i, /^(Upper|Lower)Leg/)); } if (y > 1.1 && y < 1.38 && Math.abs(x) < 0.05) arms = Math.max(arms, S.share(i, /^(Shoulder|UpperArm)/)); if (z < -0.09 && y > 0.55 && y < 0.9 && Math.abs(x) < 0.12 && S.tone[i * 4 + 1] > 190) tail.push([x, S.share(i, /^(Upper|Lower)Leg\.L/)]); }
  assert.ok(seen > 500); assert.ok(far < 0.12, 'a thigh moves the chest by ' + far.toFixed(2)); assert.ok(arms < 0.25, 'an arm moves the breastbone by ' + arms.toFixed(2)); assert.ok(tail.length > 20); tail.sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < tail.length; i++) if (tail[i][0] - tail[i - 1][0] < 0.01) step = Math.max(step, Math.abs(tail[i][1] - tail[i - 1][1])); assert.ok(step < 0.35, 'neighbours in the tail part by ' + step.toFixed(2));
});
test('the four researchers stand at ease: the elbow a little bent, the arms no wider than the cloth asks, and no jump of them between standing and walking', () => {
  const L = JSON.parse(readFileSync(url('../assets/crew/crew.json'), 'utf8')).parts.suit; for (const id of ['researcherMan', 'researcherWoman', 'fieldResearcherMan', 'fieldResearcherWoman']) { const E = L.find((s) => s.id === id); assert.ok(E.calm.lower[1] - E.calm.upper[1] >= 15, id); assert.ok(E.armsOut <= 12, id + ' stands with the arms ' + E.armsOut + ' out'); assert.ok(E.armsOut - E.armsOutMove.Walk <= 10, id); }
  assert.match(KIT, /calmStand\(clips, g\.scene, \{ \.\.\.C0, [^;]*\.\.\.\(E0\.calm \|\| \{\}\) \}/);
});
test('the breast of the women\'s lab coat moves with the chest right out to the pocket: an arm at her side does not pull the cloth off the lapel, which is another piece', () => {
  const S = suit('researcherWoman'), by = [[], []]; for (let i = 0; i < S.n; i++) { const [x, y, z] = S.at(i), a = Math.abs(x); if (y < 1.12 || y > 1.33 || z < 0.05 || a < 0.07 || a > 0.135) continue; by[a < 0.1 ? 0 : 1].push(S.share(i, /^(Shoulder|UpperArm)/)); }
  assert.ok(by[0].length > 30 && by[1].length > 30, by.map((b) => b.length).join()); for (const b of by) assert.ok(Math.max(...b) < 0.3, 'an arm moves it by ' + Math.max(...b).toFixed(2)); const mean = by.map((b) => b.reduce((s, v) => s + v, 0) / b.length); assert.ok(mean[1] - mean[0] < 0.1, mean.map((v) => v.toFixed(2)).join(' and '));
});
test('with the weight on one leg the hip stays under the women\'s lab coat: the trousers there are moved by the thigh no more than the cloth over them', () => {
  const S = suit('researcherWoman'), leg = /^(Upper|Lower)Leg/, coat = [], legs = []; for (let i = 0; i < S.n; i++) { const [x, y, z] = S.at(i); if (y < 1.0 || y > 1.12 || Math.abs(x) < 0.11 || Math.abs(x) > 0.24 || Math.abs(z) > 0.07) continue; const light = (S.tone[i * 4 + 1] / 255) ** 2; (light > 0.4 ? coat : light < 0.12 ? legs : []).push([x, y, z, S.share(i, leg)]); }
  assert.ok(coat.length > 20 && legs.length > 5, coat.length + ' ' + legs.length); let worst = 0; for (const p of legs) { let d = 9, near = null; for (const q of coat) { const e = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (e < d) { d = e; near = q; } } if (d < 0.05) worst = Math.max(worst, p[3] - near[3]); } assert.ok(worst < 0.3, 'by ' + worst.toFixed(2) + ' more');
});
test('hair cut short goes behind the ears, not over them like a helmet\'s flaps', () => {
  const H = JSON.parse(readFileSync(url('../assets/crew/crew.json'), 'utf8')).parts.hair; for (const id of ['crop', 'sidepart', 'ponytail', 'coil']) assert.equal(H.find((h) => h.id === id).fit.behind, true, id); assert.ok(H.find((h) => h.id === 'crop').fit.fringe <= 3);
});
test('a hand at rest: the four researchers have it standing and walking, a loose half fist running, and every finger a little more bent than the one before it', () => {
  const L = JSON.parse(readFileSync(url('../assets/crew/crew.json'), 'utf8')).parts.suit; for (const id of ['researcherMan', 'researcherWoman', 'fieldResearcherMan', 'fieldResearcherWoman']) assert.equal(L.find((s) => s.id === id).hands, 'rest', id);
  const R = Function('return ' + KIT.match(/export const REST_HAND = (\{[\s\S]*?\n\});/)[1])(); for (const c of ['Stand_Listen', 'Walk']) assert.ok(R.still.clips.test(c), c); for (const c of ['Run', 'Run_Back']) assert.ok(R.run.clips.test(c) && !R.still.clips.test(c), c); assert.ok(!R.still.clips.test('Wave') && !R.still.clips.test('Sit_Listen') && !R.still.clips.test('Interact'));
  const sum = (v) => v.reduce((a, b) => a + b, 0); for (const k of ['still', 'sit', 'run']) { const b = ['Index', 'Middle', 'Ring', 'Pinky'].map((f) => sum(R[k].bend[f])); for (let i = 1; i < 4; i++) assert.ok(b[i] > b[i - 1], k + ' ' + b.join(' ')); assert.ok(k !== 'run' ? b[3] < 50 : b[0] > 120 && b[3] < 200, k + ' ' + b.join(' ')); } assert.ok(R.still.apart < 0.8);
});
