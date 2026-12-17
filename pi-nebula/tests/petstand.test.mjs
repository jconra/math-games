// A PET STANDING STILL (PETS 7; the game's maker, watching a dog beside his crew member: "it looks like the dogs faces fold
// int themselves or something when they animate"; "it has it's feet moving up and down even with it is standing still, which
// doesn't look right"): what is added to a clip's pose never adds up from frame to frame (src/pets/legs.js moveClips), and a
// standing pet's paws stay down (src/pets/feet.js stay, legs.js plant).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { register } from 'node:module';
import { homedir } from 'node:os';
import { makeFoot, footStep } from '../src/pets/feet.js';

const THREE_DIR = [process.env.THREE_DIR, homedir() + '/valehex/node_modules/three'].find((d) => d && existsSync(d + '/build/three.module.js'));
if (THREE_DIR) register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: 'file://${THREE_DIR}/build/three.module.js', shortCircuit: true }; return n(s, c); }`));
const skip = THREE_DIR ? false : 'three.js not found (set THREE_DIR): NOT checked';

test('a turn added to a bone its clip holds still stays that turn, frame after frame', { skip }, async () => {
  const THREE = await import('three'), { moveClips } = await import('../src/pets/legs.js');
  const make = () => {
    const o = new THREE.Group(), neck = new THREE.Bone(), head = new THREE.Bone(); neck.name = 'neck_1'; head.name = 'head'; o.add(neck); neck.add(head);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0, 0)).toArray();
    const clip = new THREE.AnimationClip('Idle', 1, [new THREE.QuaternionKeyframeTrack('neck_1.quaternion', [0, 1], [...q, ...q])]);
    const mixer = new THREE.AnimationMixer(o); mixer.clipAction(clip).play(); return { o, neck, mixer, q: new THREE.Quaternion(...q) };
  };
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.4), off = (B) => B.neck.quaternion.angleTo(B.q);
  const B = make(); for (let i = 0; i < 30; i++) { moveClips(B, 1 / 30); B.neck.quaternion.premultiply(turn); assert.ok(Math.abs(off(B) - 0.4) < 1e-6, 'frame ' + i + ': turned ' + off(B).toFixed(2)); }
  // (the mixer alone leaves a still bone as it finds it: the turn winds on. If this ever stops being so, moveClips is not needed)
  const C = make(); let most = 0; for (let i = 0; i < 30; i++) { C.mixer.update(1 / 30); C.neck.quaternion.premultiply(turn); most = Math.max(most, off(C)); }
  assert.ok(most > 2, 'the mixer alone: wound to ' + most.toFixed(2));
});

test('the game and the Pets Lab move a pet\'s clips on only through moveClips', () => {
  for (const f of ['src/pets/pets.js', 'labs/pets/main.js']) assert.ok(!/mixer\.update\(/.test(readFileSync(new URL('../' + f, import.meta.url), 'utf8')), f);
});

test('standing: a paw its clip steps on the spot stays down; one in the air as it comes to stand is set down, once', () => {
  const o = { lo: 0.01, hi: 0.07, leg: 0.3, dt: 1 / 30, side: [1, 0], stay: true };
  const F = makeFoot(); let top = 0;
  for (let i = 0; i < 120; i++) { const y = 0.01 + 0.05 * Math.max(0, Math.sin(i * 0.2)), at = footStep(F, [0.002 * Math.sin(i * 0.2), y, 0], { ...o, h: y }); top = Math.max(top, at[1]); assert.ok(F.held, 'held, frame ' + i); }
  assert.ok(top < 0.0101, 'never off the floor: ' + top);
  const G = makeFoot(), ys = []; for (let i = 0; i < 20; i++) ys.push(footStep(G, [0, 0.05, 0], { ...o, h: 0.05 })[1]);
  assert.ok(ys[0] > 0.04 && ys.every((y, i) => !i || y <= ys[i - 1] + 1e-9) && Math.abs(ys[19] - 0.01) < 1e-9 && G.held, 'set down, never up again: ' + ys.map((y) => y.toFixed(3)));
});

test('a leg its clip stands nearly straight keeps its paw down (it was let go and stepped again five times a second)', { skip }, async () => {
  const THREE = await import('three'), { plant } = await import('../src/pets/legs.js');
  const b = (p, x, y, z) => { const k = new THREE.Bone(); k.position.set(x, y, z); p.add(k); return k; };
  const root = new THREE.Group(), hip = b(root, 0, 0.32, 0), thigh = b(hip, 0, 0, 0), shin = b(thigh, 0, -0.14, 0.03), foot = b(shin, 0, -0.14, -0.03), toes = b(foot, 0, -0.04, 0.02);
  const L = { thigh, shin, foot, toes, F: makeFoot(), lo: 0, hi: 0.06, leg: 0.33 }, rest = [thigh, shin, foot].map((k) => k.quaternion.clone()); let let_go = 0, was = false;
  for (let i = 0; i < 90; i++) {
    [thigh, shin, foot].forEach((k, j) => k.quaternion.copy(rest[j])); hip.position.y = 0.32 + 0.002 * Math.sin(i * 0.1);   // (breathing)
    plant({ root, legs: [L] }, 0, 1 / 30, true, 0, 0); if (was && !L.F.held) let_go++; was = L.F.held;
  }
  assert.ok(was && let_go === 0, 'let go ' + let_go + ' times');
});
