// Your animals, the plain rules of them (src/tame.js, src/rules_tame.js), with no page.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { TAME } from '../src/rules_tame.js?v=1'; import { factsOf, LADDER, FITS } from '../../labs/dino/feedsum.js?v=1'; import { cleanName } from '../src/cast.js?v=2';
// (tame.js stands on three.js, which node has not: its plain calls are read out of it)
const src = fs.readFileSync(new URL('../src/tame.js', import.meta.url), 'utf8'), pure = (name) => { const i = src.indexOf('export function ' + name) >= 0 ? src.indexOf('export function ' + name) : src.indexOf('export const ' + name); assert.ok(i >= 0, name); return src.slice(i, src.indexOf('\n', i)).replace('export ', ''); };
const { pickKind, handfulsLeft, moreWord, freeName } = new Function('LADDER', 'FITS', 'TAME', ['pickKind', 'handfulsLeft', 'moreWord', 'freeName'].map(pure).join('\n') + '\nreturn { pickKind, handfulsLeft, moreWord, freeName };')(LADDER, FITS, TAME);

test('the question for a handful: no harder than the child\'s step, never the same kind twice running, and not always one', () => {
  const o = { name: 'Triceratops', kg: 5480, day: 66, wants: 540 }; for (const grade of [0, 8, 20, 40, 70]) { let last = null; const seen = new Set(); for (let i = 0; i < 60; i++) { const F = factsOf(o, { fed: 6 * (1 + i % 8), feedings: 1 + i % 8, sitting: 6 }, { ate: 6, have: 42 }), k = pickKind(F, grade, last), at = LADDER.find((q) => q[1] === k)[0]; assert.ok(at <= grade, k + ' at ' + grade); assert.ok(FITS[k](F)); if (grade >= 8) assert.notEqual(k, last); last = k; seen.add(k); } if (grade >= 15) assert.ok(seen.size >= 2, grade + ': ' + [...seen]); }
});
test('how many more handfuls: counted down one by one, and never none while it does not trust you', () => {
  for (const needs of [3, 8, 12]) { let t = 0; for (let n = needs; n > 0; n--) { assert.equal(handfulsLeft(t, needs), n); t += 1 / needs; } assert.equal(handfulsLeft(1, needs), 0); } assert.equal(handfulsLeft(0.99, 8), 1); for (let needs = 2; needs <= 12; needs++) for (let n = needs; n > 0; n--) assert.equal(handfulsLeft(Math.round((needs - n) / needs * 1000) / 1000, needs), n, `${needs}: ${n}, its trust rounded as the simulation tells it`); assert.equal(moreWord(1), '1 more handful'); assert.equal(moreWord(2), '2 more handfuls');
});
test('a name is offered by itself, never one that another of yours has', () => { const used = []; for (let i = 0; i < TAME.names.length + 3; i++) { const n = freeName(used, i * 7); assert.ok(!used.includes(n), n); assert.equal(cleanName(n), n); used.push(n); } assert.equal(new Set(TAME.names).size, TAME.names.length); assert.ok(TAME.names.every((n) => n.length <= TAME.longest)); });

// ---- riding: where it goes (src/mount.js steps) ----
import { inside } from '../../labs/dino/walk.js?v=5'; import { RIDE, SEATS } from '../src/rules_tame.js?v=1'; import { MODELS } from '../../labs/dino/models.js?v=4';
const ride = fs.readFileSync(new URL('../src/mount.js', import.meta.url), 'utf8'), from = ride.indexOf('export function steps'), steps = new Function('RIDE', 'inside', 'clamp', 'wrap', ride.slice(from, ride.indexOf('\n}\n', from) + 2).replace('export ', '') + '\nreturn steps;')(RIDE, inside, (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), (a) => Math.atan2(Math.sin(a), Math.cos(a)));
const at0 = ride.indexOf('export function treads'), treads = new Function(ride.slice(at0, ride.indexOf('\n}\n', at0) + 2).replace('export ', '') + '\nreturn treads;')();
test('it is heard to tread as its back is drawn: once each time it has sunk and comes up again, at a walk and at a run, a big one and a small one; no wobble is a step, and standing still is silent', () => {
  for (const [period, high, fps] of [[0.78, 0.05, 60], [0.78, 0.05, 25], [0.36, 0.12, 60], [0.5, 0.012, 60]]) {
    const S = {}, at = []; for (let i = 0; i < 12 * fps; i++) { const t = i / fps, p = t / period, y = -high / 2 * Math.cos(2 * Math.PI * p + Math.PI) + 0.12 * high * Math.exp(-(((p % 1) - 0.02) ** 2) / 0.001) + 0.0004 * Math.sin(i * 2.4); if (treads(S, y, 1 / fps)) at.push(t); }
    assert.ok(Math.abs(at.length - 12 / period) <= 1.5, `${at.length} treads of ${(12 / period).toFixed(1)}`); for (const t of at.slice(1)) { const late = (((t / period - 0.5) % 1) + 1) % 1 * period; assert.ok(late < 0.09, 'late by ' + late.toFixed(3)); }
  }
  const S = {}; let n = 0; for (let i = 0; i < 600; i++) if (treads(S, -0.16 + 0.002 * Math.sin(i / 40), 1 / 60)) n++; assert.equal(n, 0);
});
const TRI = { walk: 1.3, top: 7, turn: 0.55, kg: 5500, half: 0.9, r: 1.0 }, SMALL = { walk: 1.4, top: 14, turn: 1.1, kg: 440, half: 0.6, r: 0.35 }, all = () => true, go = (at, secs, o, A, w = {}) => { for (let i = 0; i < secs * 60; i++) steps(at, 1 / 60, o, A, { can: all, ...w }); return at; };
test('on its back: its own walk, its own run, a big one slower to turn and to stop than a small one, and it stands still when you leave it alone', () => {
  const a = go({ x: 0, z: 0, h: 0, v: 0 }, 6, { to: 0, push: 1 }, TRI); assert.ok(Math.abs(a.v - 1.3) < 0.01 && a.z > 6 && Math.abs(a.x) < 1e-6); go(a, 8, { to: 0, push: 1, run: true }, TRI); assert.ok(Math.abs(a.v - 7 * RIDE.run) < 0.05); const z = a.z; go(a, 6, {}, TRI); assert.equal(a.v, 0); const big = a.z - z, b = go({ x: 0, z: 0, h: 0, v: 7 * RIDE.run }, 6, {}, SMALL); assert.ok(big > b.z, big + ' ' + b.z);
  const turned = (A) => { const q = { x: 0, z: 0, h: 0, v: 0 }; let t = 0; while (Math.abs(q.h - 1.5) > 0.1 && t < 20) { steps(q, 1 / 60, { to: 1.5, push: 1 }, A, { can: all }); t += 1 / 60; } return t; }; assert.ok(turned(TRI) > 1.6 && turned(TRI) < 5, '' + turned(TRI)); assert.ok(turned(SMALL) < turned(TRI)); const h = a.h; go(a, 2, {}, TRI); assert.equal(a.h, h);
});
test('on its back: a trunk stops it or it slides by, and it never gets into one; it does not go where it could not walk; and it comes out of a place it stands too near something', () => {
  for (const dx of [0, 0.5, 1.1, -0.8]) for (const run of [false, true]) { const T = [{ x: dx, z: 9, r: 0.5 }], q = { x: 0, z: 0, h: 0, v: 0 }; for (let i = 0; i < 900; i++) { steps(q, 1 / 60, { to: 0, push: 1, run }, TRI, { can: all, shapes: T }); for (const k of [-1, 0, 1]) assert.ok(inside(T[0], q.x + Math.sin(q.h) * TRI.half * k, q.z + Math.cos(q.h) * TRI.half * k, TRI.r)[0] < 0.03, `${dx} ${run} ${i}`); } if (Math.abs(dx) > 1) assert.ok(q.z > 12, 'by it: ' + q.z); }
  const shore = go({ x: 0, z: 0, h: 0.3, v: 0 }, 12, { to: 0.3, push: 1, run: true }, TRI, { can: (x, z) => z < 10 }); assert.ok(shore.z < 10); const back = go(shore, 14, { to: Math.PI, push: 1 }, TRI, { can: (x, z) => z < 10 }); assert.ok(back.z < 4, '' + back.z);
  const near = { x: 0, z: 0, h: 0, v: 0 }, T = [{ x: 1.2, z: 0, r: 0.6 }]; go(near, 5, { to: -1.2, push: 1 }, TRI, { shapes: T }); assert.ok(near.x < -2, 'out of it: ' + near.x);
});
test('a saddle is for models there are, and his two are both used', () => { const names = Object.values(MODELS).flatMap((F) => Object.values(F).map((m) => m.grown)); for (const k of Object.keys(SEATS)) assert.ok(names.includes(k), k); assert.ok(Object.values(SEATS).some((s) => s.big) && Object.values(SEATS).some((s) => !s.big)); });

// ---- what it carries ----
import { loadOf, LOAD } from '../src/rules_tame.js?v=1'; import { weight } from '../../labs/holo-ui/logic.js?v=7'; import { listOf } from '../src/batch.js?v=1';
test('what it carries goes by its weight, a round number of pounds; a small one carries nothing', () => { assert.equal(loadOf(5500), 400); assert.equal(loadOf(30), 0); for (let kg = 0; kg < 40000; kg += 130) { const lb = loadOf(kg); assert.ok(lb % LOAD.round === 0 && lb <= LOAD.most && lb >= loadOf(kg - 130)); } });
test('its pack is kept with it as a short list, and is the same pack when the game is opened again', async () => {
  const src = fs.readFileSync(new URL('../src/beastpack.js', import.meta.url), 'utf8'), at = src.indexOf('export function packOf'), { store, add } = await import('../../labs/holo-ui/logic.js?v=7'), { ITEMS } = await import('../src/goods.js?v=1'); const packOf = new Function('store', 'add', 'ITEMS', 'LOAD', src.slice(at, src.indexOf('\n', at)).replace('export ', '') + '\nreturn packOf;')(store, add, ITEMS, LOAD);
  const a = packOf([['wood', 12], ['berries', 40], ['no such thing', 3]], 400), L = JSON.parse(JSON.stringify(listOf(a))), b = packOf(L, 400); assert.equal(weight(a), weight(b)); assert.ok(weight(a) > 0 && weight(a) <= 400); assert.ok(!L.some((q) => q[0] === 'no such thing')); assert.ok(weight(packOf([['wood', 500]], 400)) <= 400);
});
test('pushed one way through jungle it finds its own way round the trunks, a small one and a Triceratops, and never through one', () => {
  for (const A of [{ walk: 1.3, top: 7, turn: 0.55, kg: 8000, half: 0.78, r: 1.13 }, { walk: 1.4, top: 14, turn: 1.1, kg: 330, half: 0.7, r: 0.52 }]) for (let seed = 1; seed <= 4; seed++) {
    let s = seed * 7919; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, T = []; for (let i = 0; i < 700; i++) { const t = { x: rnd() * 160 - 80, z: rnd() * 180 - 40, r: 0.12 + 0.2 * rnd() }; if (Math.hypot(t.x, t.z) > A.half + A.r + 1.5) T.push(t); }
    const q = { x: 0, z: 0, h: 2.5, v: 0 }; for (let i = 0; i < 40 * 60; i++) { const near = T.filter((t) => Math.hypot(t.x - q.x, t.z - q.z) < A.half + A.r + 6); steps(q, 1 / 60, { to: 0, push: 1 }, A, { can: all, shapes: near }); if (i % 20 === 0) for (const t of near) assert.ok(inside(t, q.x, q.z, A.r)[0] < 0.05, 'through a trunk'); } assert.ok(q.z > 30, `${A.kg} ${seed}: ${q.z}`);
  }
});
import { inFront } from '../src/reach.js?v=10'; import { capsuleOf } from '../../labs/ecosystem-rt/physics.js?v=36'; import { SPECIES } from '../../labs/ecosystem-rt/species.js?v=37';
test('its pack stays open wherever its sign shows: at its head, at its side, small and huge', () => {
  const src = fs.readFileSync(new URL('../src/beastpack.js', import.meta.url), 'utf8'), line = (n) => { const i = src.indexOf('export const ' + n); assert.ok(i >= 0, n); return src.slice(i, src.indexOf('\n', i)).replace('export ', ''); }, { packReach, flank } = new Function('LOAD', 'clamp', line('packReach') + '\n' + line('flank') + '\nreturn { packReach, flank };')(LOAD, (v, a, b) => Math.max(a, Math.min(b, v)));
  for (const kind of ['horned', 'clubtail', 'longneck', 'runner', 'duckbill']) { const sp = SPECIES.find((q) => q.id === kind); assert.ok(sp, kind); for (const len of [2, 4, 6.5, 8, 12, 20, 26]) { const [half, r] = capsuleOf(len, sp.shape.body), a = { half, wide: r * 2 }; let shown = 0;
    for (let k = 0; k < 48; k++) for (let d = 0.5; d < 24; d += 0.1) { const w = k * Math.PI / 24, x = Math.sin(w) * d, z = Math.cos(w) * d, t = { kind: 'yours', id: 1, x: 0, z: 0, r: Math.max(0.3, r) + 0.4, heading: 0, half: half * 0.9, use: true, reach: TAME.near.yours, last: 0.3 }; if (!inFront({ me: { x, z }, yaw: Math.atan2(-x, -z), things: [t], was: t })) continue; shown++;
      const [along, across] = flank(a, z, x), off = Math.hypot(x - across, z - along); assert.ok(off < packReach(a.wide), `${kind} ${len} m, ${Math.round(w * 57)} degrees round, ${d.toFixed(1)} m off: ${off.toFixed(2)} of ${packReach(a.wide).toFixed(2)}`); } assert.ok(shown > 50); } }
});
// (feeding, taken out of tame.js and run with a stand-in for all it asks)
function feeding({ math = false, berries = 30 } = {}) {
  const i = src.indexOf('  function start(id'), j = src.indexOf('  // IT TRUSTS YOU'); assert.ok(i > 0 && j > i); const log = [], w = { have: berries, on: null, card: null }, B = {};
  const env = { gather: { math }, view: { own: false }, me: { pos: { x: 0, z: 0 } }, carry: { hand: null, hold() {}, word: (t) => log.push(t), inv: { slots: [{ id: 'berries', n: berries }] }, A: { changed() {} } }, ask: { get isOpen() { return !!w.card; }, count() { log.push('ring'); }, fill() {}, ringOff() {}, shut() { const c = w.card; w.card = null; c?.left?.(); }, open(o) { w.card = o; } }, sounds: { play: () => null }, mouthOf: () => [1, 1, 1], floor: () => 0, THREE: { Vector3: class {} }, have: () => w.have, bodyOf: () => B, clamp: (v) => v, isle: { taming: { mouth: { high: () => 1 } } }, ARM: { high: [0, 9] }, palm: () => null, count: () => 0,
    takeOut: (inv, k, n) => { const m = Math.min(n, w.have); w.have -= m; return { n: m }; }, play() {}, over: () => null, TAME, G: { grade: () => 10, saved: () => log.push('saved') }, factsOf: () => ({}), pickKind: () => 'ate', sumOf: () => ({}), moment() {}, last: null, T: { rules: { mouthful: 6 }, of: () => ({ tame: true }), hold: () => log.push('held out'), letGo: () => log.push('let go'), wait() {}, offers: () => [{ id: 7, wants: 3 }], on: (f) => { w.on = f; } } };
  const F = new Function(...Object.keys(env), 'let J = null;\n' + src.slice(i, j) + '\nreturn { start, letGo, question, get J() { return J; } };')(...Object.values(env)); return { F, w, log };
}
test('with the questions off one of yours is fed at one press; a wild one still wants the ring held', () => {
  const a = feeding(); a.F.start(7, false); assert.equal(a.F.J.state, 'come'); assert.ok(a.log.includes('held out') && !a.log.includes('ring')); const b = feeding(); b.F.start(7); assert.equal(b.F.J.state, 'ring'); const c = feeding({ math: true }); c.F.start(7); assert.equal(c.F.J.state, 'come'); assert.match(src, /text: 'Offer berries', act: \(\) => start\(id, false\)/);
});
test('a question stays till it is answered, though the animal has had enough meanwhile; and what it ate is paid for though you had just let go', () => {
  const { F, w, log } = feeding({ math: true }); F.start(7); w.on({ what: 'ate', id: 7, food: 'hand', berries: 6 }); assert.equal(w.have, 24); F.question(); assert.ok(w.card); w.on({ what: 'full', id: 7 }); assert.ok(w.card, 'the card is still up'); assert.ok(F.J); const card = w.card; w.card = null; card.done(); assert.equal(F.J, null); assert.ok(log.includes('It is full'));
  const b = feeding({ math: true }); b.F.start(7); b.F.letGo(); b.w.on({ what: 'ate', id: 7, food: 'hand', berries: 6 }); assert.equal(b.w.have, 24); assert.equal(b.F.J, null); const c = feeding({ math: true }); c.F.start(7); c.w.on({ what: 'full', id: 7 }); assert.equal(c.F.J, null, 'with no question up it is over at once');
});
test('got up on, it is with you from then on: a game shut in the saddle finds it beside you', () => { const up = ride.slice(ride.indexOf('  function up(id)'), ride.indexOf('  function spot()')); assert.match(up, /T\.ride\(id,[\s\S]*T\.order\(id, 'follow', \{ who: 0 \}\)[\s\S]*G\.saved\(\)/); });
