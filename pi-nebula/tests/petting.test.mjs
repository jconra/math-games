// THE PET BUTTON (PETS 3): standing next to a pet the game offers "Pet" in its own prompt; a small dog comes to the
// nearer leg and puts its paws up a few seconds, a bigger dog leans on the legs and rubs, a cat rubs along a leg once
// and walks off and is not offered again for a while; never while it sleeps, steps out of someone's way, or dashes;
// walking away lets go from any point. And the long steps: each pet's gaits in turn, walk under trot under dash under bound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PETS, sizeOf } from '../src/pets/kinds.js';
import { MODELS } from '../src/pets/models.js';
import { PETTING, petHow, petOffered, paceOf, briskOf, dashOf, boundOf } from '../src/pets/petlife.js';

const SMALL = ['BostonTerrier', 'FrenchBulldog', 'Chihuahua', 'Dachshund', 'Corgi', 'Beagle', 'ScottishTerrier'];
const near = { dist: 1, dy: 0, kind: 'dog', act: 'stand', why: null, lying: false, petting: false, bounding: false, catUntil: 0, now: 100 };

test('offered when standing next to one, awake; not asleep, lying, being petted, on its way out of someone\'s path, or dashing', () => {
  assert.ok(petOffered(near));
  assert.ok(petOffered({ ...near, act: 'walk', why: 'roam' }), 'a pet walking about can be called over');
  assert.ok(!petOffered({ ...near, dist: PETTING.reach + 0.01 }), 'too far');
  assert.ok(!petOffered({ ...near, dy: 1 }), 'another deck');
  assert.ok(!petOffered({ ...near, act: 'rest' }) && !petOffered({ ...near, lying: true }), 'asleep or lying');
  assert.ok(!petOffered({ ...near, petting: true }));
  assert.ok(!petOffered({ ...near, act: 'walk', why: 'yield' }), 'stepping out of someone\'s path');
  assert.ok(!petOffered({ ...near, kind: 'cat', act: 'walk', why: 'dash' }) && !petOffered({ ...near, bounding: true }), 'dashing or bounding');
  assert.ok(PETTING.reach >= 1 && PETTING.reach <= 2, 'next to it: about an arm and a step');
});

test('a cat lets you once, then not again for a while; a dog any time', () => {
  const cat = { ...near, kind: 'cat' };
  assert.ok(petOffered(cat));
  assert.ok(!petOffered({ ...cat, catUntil: 100 + PETTING.catAgain, now: 101 }));
  assert.ok(petOffered({ ...cat, catUntil: 100 + PETTING.catAgain, now: 100 + PETTING.catAgain + 1 }));
  assert.ok(PETTING.catAgain >= 60, 'a while: minutes, not seconds');
  assert.ok(petOffered({ ...near, catUntil: 1e9 }), 'the wait is a cat\'s only');
});

test('what each does: the seven small dogs paws up, the other dogs rub, the cats rub once and go', () => {
  for (const p of PETS) {
    const c = MODELS[p.id].clips, paws = !!(c.PawsUp && c.PawsUpHold && c.PawsDown), how = petHow(p.kind, paws);
    assert.equal(how, p.kind === 'cat' ? 'cat' : SMALL.includes(p.id) ? 'paws' : 'rub', p.id);
    assert.ok(c.RubLeft && c.RubRight, p.id + ': its rub clips');
  }
  // (a few seconds up on the leg; a step of the player's lets go)
  assert.ok(PETTING.hold[0] >= 2 && PETTING.hold[1] <= 5 && PETTING.hold[1] > PETTING.hold[0]);
  assert.ok(PETTING.moved > 0.2 && PETTING.moved < 1 && PETTING.going > 0.3 && PETTING.going < 1.3 && PETTING.leave > PETTING.reach, 'let go as soon as the player sets off');
});

test('the game: the prompt is the game\'s own, "Pet" with its key beside it (never a number), pressed once; walking away lets go from any point', () => {
  const src = readFileSync(new URL('../src/pets/pets.js', import.meta.url), 'utf8');
  assert.ok(src.includes("'pnj-prompt ppet'") && src.includes('Pet<kbd>E</kbd>'), 'the job prompt\'s look, E beside "Pet"');
  assert.ok(!/<kbd>\d<\/kbd>/.test(src), 'no key number in the button');
  assert.ok(src.includes("e.key !== 'e'") && src.includes("addEventListener('click'"), 'E on a keyboard, a tap on a phone');
  // (cancel: the player moved or gone off, from coming, up, holding or going down; a dog up on the leg gets down first)
  assert.ok(src.includes('PETTING.moved') && src.includes('PETTING.leave') && src.includes('PETTING.going') && src.includes('function petCancel('));
  assert.ok(/cur\.clip === 'PawsUp' \|\| cur\.clip === 'PawsUpHold'\)[^]*?clip: 'PawsDown'/.test(src), 'let go while up: it comes down first');
  assert.ok(src.includes('P.catUntil = now + PETTING.catAgain'));
  // (no score, reward or meter: nothing but the pet's own clips)
  assert.ok(!/credits|reward|score\+\+|meter/i.test(src.slice(src.indexOf('// PRESSED'), src.indexOf('// THE PROMPT'))));
});

test('the long steps (PETS 3): each pet\'s gaits go up in turn, walk, trot, (a cat\'s dash,) bound; a cat strolls, a dog has purpose', () => {
  for (const p of PETS) {
    const M = MODELS[p.id], s = sizeOf(p.id, M), w = paceOf(p.kind, M.clips, s), t = briskOf(p.shoulder, M.clips, s), b = boundOf(M.clips, s);
    assert.ok(w < t && t < b, p.id + ': ' + [w, t, b].map((x) => x.toFixed(2)).join(' < '));
    if (p.kind === 'cat') { const d = dashOf(M.clips, s); assert.ok(t < d && d < b, p.id + ' dash ' + d.toFixed(2)); }
    // (the long-stepped clip played near its own pace: never a slow-motion walk or a sped-up trot)
    assert.ok(t / (M.clips.Run[1] * s) > 0.85 && t / (M.clips.Run[1] * s) < 1.2, p.id + ' trot at ' + (t / (M.clips.Run[1] * s)).toFixed(2));
    assert.ok(w / (M.clips.Walk[1] * s) > 0.6 && w / (M.clips.Walk[1] * s) <= 1.05, p.id + ' walk at ' + (w / (M.clips.Walk[1] * s)).toFixed(2));
  }
  const dog = (id) => paceOf('dog', MODELS[id].clips, sizeOf(id, MODELS[id])), cat = paceOf('cat', MODELS.SolidGreyCat.clips, sizeOf('SolidGreyCat', MODELS.SolidGreyCat));
  assert.ok(dog('Labrador') > cat * 1.6, 'a dog walks with purpose, a cat strolls');
});

test('the coats: drawn never from smaller than the half-size copy, in the game and the Pets Lab; the four mended cats\' files as listed', async () => {
  const src = readFileSync(new URL('../src/pets/coatlook.js', import.meta.url), 'utf8');
  assert.match(src, /textureGrad\(map/, 'samples the half-size copy itself');
  assert.match(src, /coatFar <= 4\.0/, 'as before up to the half-size copy');
  assert.match(src, /#include <map_fragment>/);
  assert.match(src, /customProgramCacheKey/, 'its own shader, not shared with other things\' materials');
  for (const f of ['../src/pets/pets.js', '../labs/pets/main.js']) assert.match(readFileSync(new URL(f, import.meta.url), 'utf8'), /coatLook\(m\)/, f);
  const { statSync } = await import('node:fs');
  for (const id of ['CalicoCat', 'TuxedoCat', 'BrownTabbyCat', 'TortoiseshellCat']) assert.equal(statSync(new URL('../assets/pets/' + id + '.glb', import.meta.url)).size, MODELS[id].bytes, id);
});
