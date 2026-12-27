// Waiting for the graphics card without standing still (gpuwait.js), with a card made of numbers. No page.
import test from 'node:test'; import assert from 'node:assert/strict'; import { programs, known, rehearse, sure, done } from '../gpuwait.js?v=1';
const tick = () => new Promise((go) => setTimeout(go, 1));
// a renderer of numbers: a program is ready some looks after it was asked for
function card(looks = 3) {
  const props = new Map(), made = [], R = { compiled: 0, drawn: [], target: null, info: { programs: made }, properties: { get: (m) => { if (!props.has(m)) props.set(m, {}); return props.get(m); } }, getRenderTarget: () => R.target, setRenderTarget: (t) => { R.target = t; },
    compile(lot, camera, scene) { R.compiled++; const got = new Set(); lot.traverse((o) => { for (const m of [].concat(o.material || [])) { const p = { left: looks, isReady: () => --p.left <= 0, asked: 0, at: R.target, getUniforms() { p.asked++; }, getAttributes() {} }; R.properties.get(m).currentProgram = p; made.push(p); got.add(m); } }); return got; },
    render(scene) { R.drawn.push(scene); }, drop: (m) => props.delete(m), getContext: () => ({}) }; return R;
}
const thing = (uuid, more = {}) => ({ material: { uuid }, layers: { test: () => true }, ...more }), sceneOf = (list) => ({ traverseVisible: (f) => list.forEach(f) });
test('things made of the same stuff are asked for once, for the target they will be drawn into, and the target is put back', async () => {
  const R = card(); R.target = 'before'; await programs(R, [thing('a'), thing('a'), thing('b'), thing('a', { isInstancedMesh: true })], {}, {}, 'picture');
  assert.equal(R.compiled, 1); assert.equal(R.info.programs.length, 3); assert.ok(R.info.programs.every((p) => p.left <= 0 && p.at === 'picture')); assert.equal(R.target, 'before');
});
test('a material let go of while its program is made is not waited for', async () => {
  const R = card(1e9), o = thing('a'), p = programs(R, [o], {}, {}); R.drop(o.material); await Promise.race([p, tick().then(tick).then(() => new Promise((_, no) => setTimeout(() => no(new Error('still waiting')), 200)))]);
  sure(R); const q = thing('b'), w = R.compileAsync({ traverse: (f) => f(q) }, {}); R.drop(q.material); await w;
});
test('tried out first, nothing is drawn to the screen but all of it is asked for; a picture kept for later is drawn', async () => {
  const R = card(), a = sceneOf([thing('a'), thing('b')]), was = R.render; await rehearse(R, () => { R.render(a, { layers: {} }); R.target = 'kept'; R.render('b', {}); R.target = null; });
  assert.deepEqual(R.drawn, ['b']); assert.equal(R.info.programs.length, 2); assert.equal(R.render, was); assert.throws(() => rehearse(R, () => { throw new Error('x'); })); assert.equal(R.render, was);
});
test('every finished program is asked what it holds, once', async () => { const R = card(1); await programs(R, [thing('a'), thing('b')], {}, {}); await known(R, tick); await known(R, tick); assert.deepEqual(R.info.programs.map((p) => p.asked), [1, 1]); await done(R, tick); });
