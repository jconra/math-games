// The nights and what can happen to you, the plain rules of them: src/nights.js, src/rules_danger.js, and what of danger.js, leftpack.js and knock.js asks for no page. How animals take people: labs/ecosystem-rt/tests/people.test.mjs.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
import { DANGER, cotLast, keepsAwake } from '../src/rules_danger.js?v=8'; import { STRONG } from '../../labs/dino/fence.js?v=6'; import { inFront } from '../src/reach.js?v=15'; import { POWER } from '../src/rules_power.js?v=1'; import { nightOf, nowOf } from '../src/nights.js?v=8'; import { ITEMS } from '../src/goods.js?v=8'; import { MIND } from '../../labs/ecosystem-rt/mindrules.js?v=4';
const src = (f) => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), D = src('danger.js'), P = src('leftpack.js'), line = (s, name) => { const i = Math.max(s.indexOf('export const ' + name), s.indexOf('export function ' + name)); assert.ok(i >= 0, name); return s.slice(i, s.indexOf('\n', i)).replace('export ', ''); };
const { through, reaches } = new Function(line(D, 'through') + '\n' + line(D, 'reaches') + '\nreturn { through, reaches };')(), { isRaw, rawOf } = new Function('ITEMS', 'DANGER', line(P, 'isRaw') + '\n' + line(P, 'rawOf') + '\nreturn { isRaw, rawOf };')(ITEMS, DANGER);

test('Friendly: every night is quiet, whatever the seed, the day and the weather, and no hour of it is one when something comes', () => {
  for (let seed = 0; seed < 60; seed++) for (let day = 0; day < 60; day++) { const n = nightOf(seed, day, 'friendly', { storm: () => ({ from: 19, to: 28 }) }); assert.equal(n.kind, 'quiet'); assert.equal(n.n, 0); } for (const scare of ['friendly', null, undefined, '', 'something else']) for (let h = 0; h < 24; h += 0.5) { const q = nowOf(3, 2, h, scare, { storm: () => ({ from: 0, to: 40 }) }); assert.ok(!q.on && !q.soon, scare + ' ' + h); }
});
test('Friendly: the page itself takes no blow from an animal, and calls none (danger.js says so before anything else)', () => { assert.match(D, /function hurt\([^\n]*\{\n\s+if \(scare\(\) === 'friendly' && why === 'animal'\) return false;/); assert.deepEqual(MIND.hunts.friendly, {}); });
test('Adventure: they come on the first night, about every second one, never more than two quiet nights running, two to four of them, and before dawn they are gone; the same each time it is asked', () => {
  let came = 0, all = 0; for (let seed = 0; seed < 200; seed++) { let quiet = 0; for (let day = 1; day < 40; day++) { const n = nightOf(seed, day, 'adventure'); assert.deepEqual(n, nightOf(seed, day, 'adventure')); if (day === 1) { assert.equal(n.kind, 'raptors'); assert.equal(n.n, 2); } all++; if (n.kind === 'quiet') { quiet++; assert.ok(quiet <= DANGER.nights.quietMost, `seed ${seed} day ${day}`); } else { quiet = 0; came++; assert.ok(n.from >= 20 && n.from < 22 && n.to > n.from + 2 && n.to <= 28.7, JSON.stringify(n)); assert.ok(n.n >= 2 && n.n <= 4); } } } assert.ok(came / all > 0.42 && came / all < 0.66, 'share ' + came / all);
});
test('Scary: a night of thunder is the big one\'s, and the others are as on Adventure', () => { const o = { storm: (d) => (d % 2 ? { from: 20, to: 26 } : null) }; assert.deepEqual(nightOf(1, 3, 'scary', o), { kind: 'storm', from: 20, to: 26, n: 1, day: 3 }); assert.equal(nightOf(1, 3, 'adventure', o).kind === 'storm', false); let r = 0; for (let d = 2; d < 80; d += 2) if (nightOf(1, d, 'scary', o).kind === 'raptors') r++; assert.ok(r > 10); });
test('after midnight it is still the night before\'s, and it is over with the morning', () => { const s = { storm: () => ({ from: 20, to: 26.5 }) }; assert.ok(nowOf(1, 5, 21, 'scary', s).on); assert.ok(nowOf(1, 6, 1, 'scary', s).on); assert.equal(nowOf(1, 6, 1, 'scary', s).day, 5); assert.ok(!nowOf(1, 6, 3, 'scary', s).on); assert.ok(nowOf(1, 6, 3, 'scary', s).over); assert.ok(nowOf(1, 5, 19.7, 'scary', s).soon && !nowOf(1, 5, 19.7, 'scary', s).on); assert.ok(!nowOf(1, 5, 12, 'scary', s).soon); });
test('a blow does not go through a fence that stands, nor through a shut gate; it does through a gap and an open one; and it has to reach you', () => {
  const piece = (x0, x1, more = {}) => ({ a: [x0, 0, 5], b: [x1, 0, 5], built: true, gate: false, open: false, ...more }), run = (...pieces) => [{ pieces }]; assert.ok(through(run(piece(-2, 2)), { x: 0, z: 0 }, { x: 0, z: 9 })); assert.ok(!through(run(piece(-2, 2)), { x: 0, z: 0 }, { x: 0, z: 4 })); assert.ok(!through(run(piece(-6, -2), piece(2, 6)), { x: 0, z: 0 }, { x: 0, z: 9 })); assert.ok(!through(run(piece(-2, 2, { built: false })), { x: 0, z: 0 }, { x: 0, z: 9 })); assert.ok(through(run(piece(-2, 2, { gate: true })), { x: 0, z: 0 }, { x: 0, z: 9 })); assert.ok(!through(run(piece(-2, 2, { gate: true, open: true })), { x: 0, z: 0 }, { x: 0, z: 9 }));
  assert.ok(reaches({ x: 0, z: 0 }, 3, { x: 0.9, z: 0 })); assert.ok(!reaches({ x: 0, z: 0 }, 3, { x: 1.6, z: 0 })); assert.ok(reaches({ x: 0, z: 0 }, 12, { x: 2.2, z: 0 })); assert.ok(!reaches({ x: 0, z: 0 }, 12, { x: 3, z: 0 }));
});
test('what is left where you fell is raw: tools, weapons, what they shoot, food and drink stay with you, whatever else is made later', () => {
  for (const id of ['wood', 'stone', 'fibre', 'ore', 'hide', 'rope', 'rock', 'copperore', 'sulfur', 'iron', 'copper', 'board']) if (ITEMS[id]) assert.ok(isRaw(id), id); for (const [id, I] of Object.entries(ITEMS)) if (I.use || I.tool || I.one || ['arrow', 'round', 'dart', 'saddle', 'bigsaddle'].includes(id)) assert.ok(!isRaw(id), id);
  assert.deepEqual(rawOf([{ id: 'wood', n: 4 }, null, { id: 'axe', n: 1 }, { id: 'berries', n: 9 }, { id: 'wood', n: 2 }, { id: 'stone', n: 1 }]), [['wood', 6], ['stone', 1]]);
});
test('nobody dies: you wake with half your health and never with less than so much food and water; a raptor\'s blow is a sixth of it, and the biggest leaves you some', () => { assert.ok(DANGER.down.wake >= 40 && DANGER.down.food > 0); for (const [k, R] of Object.entries(MIND.hunters)) if (R.harm) assert.ok(R.harm[1] < 100, k); assert.deepEqual(MIND.hunters.raptor.harm, [15, 20]); assert.deepEqual(MIND.hunters.tyrant.harm, [60, 60]); assert.ok(DANGER.hit.safe >= 1.5); });
test('what a blow takes of a wall: logs give to the big one at its second lean, a wall of stone or iron stands a whole night of it, and claws take ten bouts and more to bring a piece down', () => {
  const W = DANGER.wear, leans = (k) => Math.ceil(STRONG[k] / W.lean); assert.equal(leans('wood'), 2); assert.ok(leans('stone') > 6 && leans('metal') > 6); assert.ok(W.claw > 0 && STRONG.wood / W.claw >= 8, 'a bout is a tenth of it at the most'); assert.ok(W.top < W.claw); for (const v of Object.values(W)) assert.ok(Number.isInteger(v) && v > 0, 'whole numbers: they stand on a sign');
});
test('what a fall comes to is written down at the blow, not when the eyes are shut: a page closed in between neither loses the raw things nor keeps them, and you wake on the cot', () => {
  const i = D.indexOf('  function hurt('), h = D.slice(i, D.indexOf('\n  M.on(', i)); for (const w of ['left.leave(', 'vital.health = C.down.wake', 'fell = true']) assert.ok(h.indexOf(w) > 0 && h.indexOf(w) < h.lastIndexOf('G.saved()'), w); assert.match(D, /left: left\.plain\(\), fell, meat: hunted\.plain\(\) \}/); assert.match(D, /if \(had\.fell\) \{ fell = true; K\.wake\(\); \}/); assert.match(D, /get holds\(\) \{ return K\.busy; \}/);
});
test('a small animal brought down is food, a big one is not; never on Friendly', () => { const H = src('hunted.js'), { meatOf } = new Function('DANGER', line(H, 'meatOf') + '\nreturn { meatOf };')(DANGER); assert.equal(meatOf(3), 1); assert.equal(meatOf(50), 4); assert.equal(meatOf(500), 0); assert.ok(ITEMS.meat && ITEMS.meat.use === 'food' && !isRaw('meat')); assert.match(D, /may: \(\) => scare\(\) !== 'friendly'/); });
test('meat that does not all fit: what is taken is taken once, the rest lies there still, and only an empty place is cleared', () => {
  const code = src('hunted.js').replace(/^import .*$/gm, '').replace(/export /g, ''), { makeHunted } = new Function('DANGER', 'THREE', code + '\nreturn { makeHunted };')(DANGER, { Vector3: class { constructor(x, y, z) { this.x = x; this.y = y; this.z = z; } } });
  let room = 1, got = 0, full = 0, saved = 0; const taken = [], G = { isle: { heightAt: () => 0 }, carry: { fits: (k, n) => Math.min(n, room), take: (k, n) => { got += n; room -= n; }, full: () => { full++; } }, saved: () => { saved++; } };
  const H = makeHunted(G, { M: { taken: (...a) => taken.push(a) }, may: () => true, tell() {} }); H.on({ x: 1, z: 2, kg: 36 }); H.list[0].t = -9999; const see = () => { const out = []; H.here({ x: 1, z: 2 }, out); return out; };
  const t = see()[0]; H.use(t); assert.equal(got, 1); assert.equal(H.list[0].n, 2); assert.equal(taken.length, 0); H.use(t); assert.equal(got, 1); assert.equal(full, 1); room = 9; H.use(t); H.use(t); assert.equal(got, 3); assert.deepEqual(taken, [[1, 2]]); assert.equal(see().length, 0); assert.equal(saved, 3 /* (brought down, and twice taken from: what lies there is in the save) */);
});
test('no system stands in the list twice (two branches come together line by line, and then tame, power and home ran double)', () => {
  const S = src('systems.js'), names = [...S.slice(S.indexOf('export const LIST')).matchAll(/^  \['(\w+)', \(\) => import/gm)].map((m) => m[1]); assert.ok(names.length >= 8 && names.includes('danger')); assert.deepEqual(names, [...new Set(names)]);
});
test('while your eyes are shut three hours are three hours to the step, however slow the page is; and then the island goes on at its own pace', () => {
  assert.match(D, /const to = isle\.pass\(h\)/); const lab = new URL('../../labs/ecosystem-rt/', import.meta.url).href;
  // (in a program of its own: an engine runs on for ever)
  const code = `const { makeEngine } = await import('${lab}engine.js?v=41'), { TPD } = await import('${lab}world.js?v=36'), { settingsWith } = await import('${lab}settings.js?v=37'); const E = makeEngine(() => {}), wait = (ms) => new Promise((r) => setTimeout(r, ms)); E.handle({ type: 'start', settings: settingsWith({}) }); while (!E.sim) await wait(20);
    const to = E.sim.tick + Math.round(3 / 24 * TPD); E.handle({ type: 'speed', v: 500, to }); const t0 = Date.now(); while (E.sim.tick < to && Date.now() - t0 < 20000) await wait(20); const got = E.sim.tick - to; await wait(700); console.log(JSON.stringify({ got, after: E.sim.tick - to })); process.exit(0);`;
  const r = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { timeout: 40000, stdio: ['ignore', 'pipe', 'ignore'] })); assert.ok(r.got >= 0, 'it gets there'); assert.ok(r.after <= 4, r.after + ' steps past it after 0.7 s at its own pace');
});
test('from the blow that takes the last of it the picture is not yours, and no second blow in that moment picks you up again', () => { const K = src('knock.js'); assert.match(K, /get busy\(\) \{ return !!S && \(S\.ph !== 'hit' \|\| S\.fell\); \}/); assert.match(K, /push\(from, much = 1, fell = false\) \{\s+if \(K\.busy\) return;/); });
test('a blow and the cot take your hands off everything, before the pack is laid down: every part lets go, a question left open is put away, one that throws keeps no other from it, and the page of settings stays', () => {
  const { letGoOf } = new Function(line(D, 'letGoOf') + '\nreturn { letGoOf };')(), asked = [], told = [], part = (n) => ({ aside() { asked.push(n); return true; } });
  letGoOf({ weather: {}, stations: part('stations'), orders: { aside() { asked.push('orders'); throw new Error('no'); } }, power: part('power'), danger: part('danger'), settings: part('settings') }, { stop() { asked.push('build'); } }, (e) => told.push(e.message));
  assert.deepEqual(asked, ['stations', 'orders', 'power', 'build']); assert.deepEqual(told, ['no']); assert.doesNotThrow(() => letGoOf({}, undefined));
  const blow = D.slice(D.indexOf('  function hurt(n'), D.indexOf('  M.on((e) =>')), at = (w) => { const i = blow.indexOf(w); assert.ok(i > 0, w); return i; }; assert.ok(at('letGo();') < at('vital.health - n') && at('letGo();') < at('left.leave(') && at('left.leave(') < at('K.push('));
  assert.match(D, /const lieDown = \(\) => \{ letGo\(\); K\.sleep\(\); \};/); assert.equal(D.split('K.sleep()').length, 2, 'nobody lies down but by lieDown'); assert.match(src('power.js'), /if \(crank\?\.job\) crank\.stop\(\)/);
});
test('the dark edges fade under the plan and stay away while you are hurt, and are there again on foot', () => {
  const made = [], el = () => { const e = { style: {}, append() {}, remove() {} }; made.push(e); return e; }, V = class { set() { return this; } copy() { return this; } }, THREE = { Vector3: V, Quaternion: V, Matrix4: V }, document = { createElement: el, body: el() };
  const code = src('knock.js').replace(/^import .*$/gm, '').replace(/export /g, ''), { makeKnock } = new Function('DANGER', 'THREE', 'document', code + '\nreturn { makeKnock };')(DANGER, THREE, document), page = () => made[1].style.display;
  const me = { pos: { x: 0, z: 0 }, held: false, moves: {}, c: { root: { visible: true } } }, K = makeKnock({ me, partner: {}, camera: {}, view: { yaw: 0 }, sounds: {}, walls: { move() {} } }, { spot: () => null });
  K.push({ x: 1, z: 0 }, 1); K.edge(0.5); K.step(0.02); assert.equal(page(), 'block'); assert.equal(K.busy, false); for (let i = 0; i < 100; i++) K.clear(0.02); assert.equal(page(), 'none', 'nothing of it over the plan');
  K.edge(0.5); K.step(0.02); assert.equal(page(), 'block', 'on foot again: still hurt'); assert.match(D, /above\(dt\) \{ t \+= dt; K\.clear\(dt\); R\.rest\(\);/);
});
test('a blow sends you back as far as your own feet would go, and not through the wall behind you', () => {
  const el = () => ({ style: {}, append() {}, remove() {} }), V = class { set() { return this; } copy() { return this; } }, THREE = { Vector3: V, Quaternion: V, Matrix4: V }, document = { createElement: el, body: el() }, code = src('knock.js').replace(/^import .*$/gm, '').replace(/export /g, ''), { makeKnock } = new Function('DANGER', 'THREE', 'document', code + '\nreturn { makeKnock };')(DANGER, THREE, document);
  const back = (wall) => { const me = { pos: { x: 0, z: 0 }, held: false, moves: {}, c: { root: { visible: true } } }, K = makeKnock({ me, partner: {}, camera: {}, view: { yaw: 0 }, sounds: {}, walls: { move(p, x, z) { p.x += x; p.z += z; } }, ways: { deck: null, move(p, x, z) { if (p.x + x < -wall) return 0; p.x += x; p.z += z; return Math.hypot(x, z); } } }, { spot: () => null }); K.push({ x: 1, z: 0 }, 1); for (let i = 0; i < 60; i++) K.before(0.02); return -me.pos.x; };
  assert.ok(Math.abs(back(9) - DANGER.hit.push) < 1e-6, 'free: ' + back(9)); assert.ok(back(0.4) <= 0.4, 'a wall behind you: ' + back(0.4));
});
test('no puddle goes on trembling under the plan', () => {
  const B = src('bigone.js').replace(/^import .*$/gm, '').replace(/export /g, ''), { makeBigOne } = new Function('DANGER', B + '\nreturn { makeBigOne };')(DANGER), said = [], G = { isle: { heightAt: () => 0, weather: { shiver: (k) => said.push(k) } }, sounds: { play() {} }, me: { pos: { x: 0, z: 0 } }, camera: { position: { x: 0, y: 0 }, updateMatrixWorld() {} }, view: { yaw: 0 }, carry: {} };
  const R = makeBigOne(G, { M: {}, runs: () => [], tell() {}, line() {}, safe: () => false, night: () => ({}) }); R.on({ what: 'step', x: 5, z: 0, kg: 6000 }); R.step(0.02); assert.ok(said.at(-1) > 0.5); R.rest(); assert.equal(said.at(-1), 0); const n = said.length; R.rest(); R.step(0.02); assert.equal(said.length, n);
});
test('on Friendly nobody stays on the ground: the setting changed, or a game opened, with your partner down, and they are up again; elsewhere they wait for your hand', () => {
  const does = D.match(/step\(dt\) \{[^\n]*?(if \(mate\.down && [^\n]*?helpUp\(\);)/)?.[1]; assert.ok(does, 'asked at every step'); const run = new Function('mate', 'K', 'scare', 'helpUp', does), up = (down, busy, how) => { let n = 0; run({ down }, { busy }, () => how, () => n++); return n; };
  assert.equal(up(true, false, 'friendly'), 1); for (const [down, busy, how] of [[false, false, 'friendly'], [true, true, 'friendly'], [true, false, 'adventure'], [true, false, 'scary']]) assert.equal(up(down, busy, how), 0);
});
test('your partner, set down by your bed, lets go of their work before the hours go by; and without a partner at work nothing is missed', async () => {
  const at = D.indexOf('  async function slept(how) {'), body = D.slice(at, D.indexOf('\n  }', at) + 4), names = ['G', 'M', 'hour', 'left', 'tell', 'C', 'pass', 'vital', 'mate', 'dirty', 'sounds', 'packed', 'fell'], none = () => {};
  for (const how of ['fell', 'slept']) for (const orders of [true, false]) {
    const said = [], G = { of: orders ? { orders: { jobs: { breaks: () => said.push('lets go') } } } : {}, saved: none }, mate = { health: 10, down: true };
    const slept = new Function(...names, body + '\nreturn slept;')(G, { down: none, dismiss: none }, () => 21, { show: none }, none, DANGER, async (h) => { said.push('hours go by'); assert.ok(h > 0); }, { health: 50 }, mate, none, { play: none }, 0, true);
    await slept(how); assert.deepEqual(said, orders ? ['lets go', 'hours go by'] : ['hours go by']);
  }
});
test('with raptors at the fence, or one after you, your partner gives no hints about stones; one that only looks up, or goes, does not silence them', () => {
  const { afterYou } = new Function(line(D, 'afterYou') + '\nreturn { afterYou };')(); assert.equal(afterYou([]), false); assert.equal(afterYou([{ mind: 'watching', siege: false }]), false); assert.equal(afterYou([{ mind: 'leaving', siege: true }]), false);
  for (const m of [{ mind: 'watching', siege: true }, { mind: 'stalking' }, { mind: 'testing', siege: true }]) assert.equal(afterYou([{ mind: 'watching' }, m]), true); assert.match(D, /get near\(\) \{ return near; \}/); assert.match(src('jobrules.js'), /of\.danger\?\.near/, 'your partner asks it'); assert.match(src('orders.js'), /huntersAt\(G\.of\)/);
});
// (first met on 2026-12-27: before the console at night, a little to its left, the sign was 'Sleep till morning', and one press of E ended the night with the lights never on)
test('at night the sign before the console is the console\'s, and beside the cot it is the cot\'s, whichever was up before', () => {
  const desk = { kind: 'power', id: 'power', x: 0, z: 6.95, r: 0.12, heading: Math.PI / 2, half: 1.15, reach: POWER.board.reach, last: 0.3 }, cot = (x) => ({ kind: 'cot', id: 'cot', x: DANGER.cot.at[0], z: DANGER.cot.at[1], r: 0.42, reach: 1.7, last: cotLast(x) });
  const seen = (x, z, yaw = Math.PI, was = null) => inFront({ me: { x, z }, yaw, things: [desk, cot(x)], was })?.kind;
  // (as near as the cot lets you: it is 0.74 m wide, its front 0.37 m from its middle)
  for (const x of [-0.15, 0, 0.15, 0.3, 0.55, 0.8]) for (const z of [7.6, 7.72, 7.86, 7.95, 8.05]) if (x > 0.36 || z > DANGER.cot.at[1] + 0.6) assert.equal(seen(x, z), 'power', `before the console at ${x}, ${z}`);
  for (const x of [-1.5, -1.2, -0.97, -0.75]) for (const z of [7.86, 7.95, 8.1]) for (const was of [null, desk]) assert.equal(seen(x, z, Math.PI, was), 'cot', `beside the cot at ${x}, ${z}`);
  // (from the console's middle, turned to the cot)
  const to = (x, z) => Math.atan2(DANGER.cot.at[0] - x, DANGER.cot.at[1] - z); for (const [x, z] of [[0.1, 8.3], [-0.2, 7.95], [0, 7.86], [-0.3, 8.2], [0.5, 8.2]]) for (const was of [null, desk]) assert.equal(seen(x, z, to(x, z), was), 'cot', `turned to the cot at ${x}, ${z}`);
  for (const x of [0, 0.3]) assert.equal(seen(x, 7.86, Math.PI, cot(x)), 'power', 'walked over from the cot');
});
test('look out is said when it is meant for you: you are the one it is after, or you stand beside your partner; not when it is after them, far off, and you are in the lab', () => {
  const meant = new Function(line(D, 'meantForYou') + '\nreturn meantForYou;')(); assert.equal(meant(0, 50, false), true); assert.equal(meant(1, 6, false), true); assert.equal(meant(1, 35, false), false); assert.equal(meant(1, 6, true), false); assert.equal(meant(-1, 2, false), false); assert.match(D, /e\.what === 'crouch'\) \{ if \(meant\(e\.who\)\) line\('look out'/);
});
// (found on 2026-12-27: its head end stood 15 cm inside the wall, its long side in the console's cabinet, and one end plate of the console came up through the cloth)
test('the cot stands clear of the wall, of the console and of the desk, with room to walk by, and its lamp hangs over the pillow', () => {
  const { at: [x, z], long, lamp } = DANGER.cot, wide = 0.74, x0 = x - long / 2, x1 = x + long / 2, z0 = z - wide / 2, z1 = z + wide / 2, C = fs.readFileSync(new URL('../../labs/wormhole/rooms/control.js', import.meta.url), 'utf8');
  const [, back] = C.match(/P\('labConsole', 0, ([\d.]+), N, 'window'\)/), [, front] = C.match(/p\.slab\('white', -hl, hl, 0\.1, 0\.66, 0\.02, ([\d.]+), /), [, under, end] = C.match(/p\.slab\('white2', s \* hl - 0\.03, s \* hl \+ 0\.03, 0, ([\d.]+), 0, ([\d.]+), /), [, dx, dz] = C.match(/P\('desk', (-[\d.]+), ([\d.]+), W\)/);
  assert.ok(x0 >= lamp.wall, `its head end is ${(lamp.wall - x0).toFixed(3)} m inside the wall`); assert.ok(z0 > +back + Math.max(+front, +end), 'in the console'); assert.ok(+under > 0.48, 'the console\'s end comes down on it'); assert.ok(z1 < +dz - 0.7 - 0.2, 'against the desk'); assert.ok(x1 < 0.3, 'before the console\'s middle and right there is room to stand');
  const pillow = x - long * 0.4; assert.ok(Math.abs(lamp.wall + lamp.arm - pillow) < 0.15 && lamp.up > 1 && lamp.up < 1.3);
});
test('a blow lands as its mouth gets to you: not at once from half a metre off, at the latest a moment later, and at its nearest if it goes away again', () => {
  const lands = new Function(line(D, 'lands').replace(/, HIM = .*$/, ';') + '\nreturn lands;')(), H = DANGER.hit, run = (at, up = () => 1, bit = 9) => { const b = { t: 0, near: Infinity, m: null, bit: false }; let n = 0; while (n < 200 && !lands(b, at(n / 60), 0, up(n / 60), 1 / 60, H)) { n++; b.bit = n / 60 >= bit; } return [n / 60, b.near]; };
  { const [t, near] = run((t) => 0.86 - t * 2); assert.ok(t > 0.15 && t < 0.3, 'after ' + t); assert.ok(near < H.at); }   // (on its way: as it is there)
  { const [t, near] = run((t) => (t < 0.2 ? 0.9 - t : 0.7 + (t - 0.2) * 3)); assert.ok(t > 0.19 && t < 0.25, 'after ' + t); assert.ok(Math.abs(near - 0.7) < 0.03); assert.ok(reaches({ x: near, z: 0 }, 3, { x: 0, z: 0 })); }   // (it goes on by: judged by how near it was)
  assert.ok(Math.abs(run(() => 1.5)[0] - H.within) < 0.04, 'it stands there out of reach: a miss, and soon'); assert.ok(run(() => 0.2)[0] < 0.02);
  // (a tall one's head is high over you as it is there: the blow lands as it comes down, or as its jaws are told to have closed, though you have gone on a step or two by then)
  { const [t] = run(() => 0.2, (t) => (t < 0.3 ? 3 : 3 - (t - 0.3) * 12)); assert.ok(t > 0.38 && t < 0.45, 'after ' + t); } { const [t, near] = run((t) => 0.3 + t * 3, () => 2.6, 0.33); assert.ok(Math.abs(t - 0.33) < 0.02, 'after ' + t); assert.ok(near < 0.31); }
  assert.match(D, /e\.what === 'bites'\) \{ for \(const b of blows\) if \(b\.e\.id === e\.id\) b\.bit = true; \}/);
  assert.match(D, /blows\.push\(\{ e, t: 0/); assert.match(D, /if \(blow\(blows\[i\], dt\)\) blows\.splice\(i, 1\)/);
});
// (2026-12-27, a whole game played through: two raptors watched from the trees 25 and 29 m off all night long, and the cot said "Not with something outside" till morning)
test('what only watches from the trees keeps nobody awake; what is right at the lab does, on Scary from farther off, and one that is leaving never', () => {
  const L = { x: 100, z: -40 }, at = (d, ph = 'stalk') => ({ x: L.x + d * 0.6, z: L.z + d * 0.8, ph }), S = DANGER.sleep; assert.ok(S.near > 12.5 + 4 && S.near < 25 && S.scary > S.near, 'the wall is at 12.5');
  for (const scare of ['adventure', 'scary']) { assert.ok(keepsAwake(at(14), L, scare)); assert.ok(!keepsAwake(at(14, 'leave'), L, scare)); assert.ok(!keepsAwake(at(45), L, scare)); } for (const d of [25, 29]) { assert.ok(!keepsAwake(at(d), L, 'adventure')); assert.ok(keepsAwake(at(d), L, 'scary')); }
});
