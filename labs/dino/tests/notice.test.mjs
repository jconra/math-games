// a plant eater notices a person (notice.js): who, when, for how long, never two together; the driver goes on with what it was at; nothing of it reaches the simulation
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { makeCrowd, ST } from '../driver.js?v=10';
import { makeNotice, eatsPlants, pull, reachOf, careOf, LOOK } from '../notice.js?v=7';
import { DIALS } from '../dials.js?v=7';
import { SPECIES } from '../../ecosystem-rt/species.js?v=39';
const clips = JSON.parse(readFileSync(new URL('../models/clips.json', import.meta.url))), info = (m) => clips[m].clips, DT = 1 / 30;
const horned = (id, x, z, o = {}) => ({ id, model: 'Triceratops', kind: 'horned', len: 8, scale: 8, x, z, v: 0, pose: ST.GRAZE, plants: true, young: false, ...o });
// a run of it: animals, people(t) -> [{x,z}|null], seconds; told(t, animals): what the simulation has them do. Gives each look { id, from, to, d } and every frame's poses
function play({ animals, people, secs, told = () => {}, watch = 99, on = true, keep = false, warm = 15 }) {
  const crowd = makeCrowd({ info }), notice = makeNotice(), looks = [], now = new Map(), frames = [];
  for (let k = -Math.round(warm / DT); k < secs / DT; k++) {
    const t = k * DT; told(t, animals); const ps = t < 0 ? [] : people(t).map((p) => p && { y: 0, ...p });
    if (on) { notice.people(ps, DT); notice.before(DT, animals, crowd.drivers, watch); }
    const P = crowd.step(DT, animals.map((a) => ({ id: a.id, kind: a.kind, model: a.model, state: a.pose, v: a.v, x: a.x, z: a.z, s: a.scale }))); if (on) notice.after(P, DT);
    for (const a of animals) { const L = on && notice.of(a.id), was = now.get(a.id); if (L && !was) { const w = { id: a.id, from: t, to: null, d: Math.min(...ps.filter(Boolean).map((p) => Math.hypot(p.x - a.x, p.z - a.z))) }; looks.push(w); now.set(a.id, w); } else if (!L && was) { was.to = t; now.delete(a.id); } }
    if (keep) frames.push(new Map([...P].map(([id, p]) => [id, structuredClone(p)])));
  }
  return { looks, frames, crowd, notice };
}
const walkTo = (d0, d1, v) => (t) => [{ x: 0, z: Math.max(d1, d0 - v * t) }], herd = (n, o = {}) => Array.from({ length: n }, (_, i) => horned(i + 1, (i % 4) * 7 - 10, -Math.floor(i / 4) * 7, typeof o === 'function' ? o(i) : o));

test('how much a person is noticed goes up smoothly as he comes nearer and goes faster, and a big animal notices from further', () => {
  for (const len of [2, 8, 24]) for (const v of [0, 0.5, 1.6, 3, 5]) { let was = 0; for (let d = 60; d >= 0; d -= 0.25) { const g = pull(d, v, len); assert.ok(g >= was - 1e-12 && g - was < 0.25, `${len} ${v} ${d}`); was = g; } assert.ok(pull(3, v, len) > 0); assert.equal(pull(60, v, len), 0); }
  for (let d = 1; d < 25; d++) for (let v = 0; v < 5; v += 0.1) { const g = pull(d, v + 0.1, 8) - pull(d, v, 8); assert.ok(g >= -1e-12 && g < 0.3); } assert.ok(reachOf(2) < reachOf(8) && reachOf(8) < reachOf(20)); assert.ok(reachOf(60) === LOOK.reach.most);
});
test('the ones that look are the plant eaters of the land: no meat eater, nothing that flies or swims, not the small mammal', () => assert.deepEqual(SPECIES.filter(eatsPlants).map((s) => s.id).sort(), ['clubtail', 'domehead', 'duckbill', 'horned', 'longneck', 'plateback', 'runner']));
test('walking up to a herd: most look up, each in its own time and never two together; walking past it, some never do', () => {
  const A = play({ animals: herd(12), people: walkTo(40, 6, 1.6), secs: 60 }), first = new Map(); for (const l of A.looks) if (!first.has(l.id)) first.set(l.id, l); assert.ok(first.size >= 5, 'only ' + first.size + ' looked');
  const ups = A.looks.map((l) => l.from).sort((a, b) => a - b), downs = A.looks.filter((l) => l.to).map((l) => l.to).sort((a, b) => a - b); for (const L of [ups, downs]) for (let i = 1; i < L.length; i++) assert.ok(L[i] - L[i - 1] > 0.3, 'two together: ' + L[i - 1] + ' ' + L[i]);
  const B = play({ animals: herd(12), people: (t) => [{ x: -45 + 1.6 * t, z: 8 }], secs: 56 }); assert.ok(new Set(B.looks.map((l) => l.id)).size <= 9 && B.looks.length >= 2, B.looks.length + ' looked at one walking by'); for (const l of B.looks) assert.ok(l.d < reachOf(8) + 8);
});
test('it watches a few seconds, a young one longer, and goes back to what it was at', () => {
  const far = (o) => Array.from({ length: 40 }, (_, i) => play({ animals: [horned(i + 1, 0, 0, o)], people: walkTo(20, 5, 1.6), secs: 45, keep: i < 6 })), old = far({}), kid = far({ young: true }), first = (R) => R.map((r) => r.looks[0]).filter((l) => l && l.to).map((l) => l.to - l.from), mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const a = first(old), b = first(kid); assert.ok(a.length > 20 && b.length > 20); assert.ok(Math.min(...a) > 2.5 && Math.max(...a) < 14, Math.min(...a) + ' ' + Math.max(...a)); assert.ok(mean(b) > 1.25 * mean(a), mean(b) + ' ' + mean(a));
  for (const pose of [ST.GRAZE, ST.DRINK]) for (let i = 1; i < 12; i++) { let k = 0, up = false, head = false, back = 0; const R = play({ animals: [horned(i, 0, 0, { pose })], people: walkTo(20, 5, 1.6), secs: 40, keep: true }); if (!R.looks[0]?.to) continue; const at = (t) => R.frames[Math.round((t + 15) / DT)].get(i); assert.equal(at(R.looks[0].to - 0.3).a.clip, 'Idle'); assert.equal(at(R.looks[0].to + 0.1).a.clip, pose === ST.GRAZE ? 'Eat' : 'Drink'); }
});
test('one that stood a moment between two bites as it noticed goes on eating too, and as slowly', () => {
  let n = 0; for (let i = 1; i < 60; i++) { const R = play({ animals: [horned(i, 0, 0)], people: walkTo(20, 5, 1.6), secs: 40, keep: true }), at = (t) => R.frames[Math.round((t + 15) / DT)].get(i); for (const l of R.looks) { if (!l.to || l.to > 39 || at(l.from - 2 * DT).a.clip !== 'Idle') continue; n++; const p = at(l.to + 0.5); assert.equal(p.a.clip, 'Eat', 'animal ' + i); assert.ok(p.b && p.b.clip === 'Idle' && p.b.w > 0.3, 'its head went down at a jerk'); } } assert.ok(n >= 3, 'tried ' + n + ' times');
});
test('someone who stays is looked at again now and then, less each time; left alone a good while it looks as at first', () => {
  let early = 0, late = 0, n = 0; for (let i = 1; i < 25; i++) { const { looks } = play({ animals: [horned(i, 0, 0)], people: () => [{ x: 1, z: 5 }], secs: 240 }); early += looks.filter((l) => l.from < 60).length; late += looks.filter((l) => l.from >= 120 && l.from < 180).length; n += looks.filter((l) => l.from < 120).length; } assert.ok(early > 0 && late < 0.6 * early, early + ' ' + late); assert.ok(n / 24 > 0.8 && n / 24 < 8, 'in two minutes: ' + n / 24);
});
test('one running at it is noticed from further off, and sooner', () => {
  let slow = [], fast = []; for (let i = 1; i < 25; i++) { const a = play({ animals: [horned(i, 0, 0)], people: walkTo(60, 6, 1.6), secs: 45 }).looks[0], b = play({ animals: [horned(i, 0, 0)], people: walkTo(60, 6, 5), secs: 45 }).looks[0]; if (a) slow.push(a.d); if (b) fast.push(b.d); } const mid = (l) => l.sort((x, y) => x - y)[l.length >> 1]; assert.ok(fast.length >= slow.length); assert.ok(mid(fast) > mid(slow) + 1, mid(fast) + ' ' + mid(slow));
});
test('one asleep, lying low, walking, fighting or a meat eater takes no notice', () => {
  for (const o of [{ pose: ST.REST }, { v: 1.2, pose: ST.WANDER }, { pose: ST.FIGHT }, { pose: ST.FLEE }, { plants: false }]) assert.equal(play({ animals: herd(8, o), people: walkTo(30, 2, 3), secs: 40 }).looks.length, 0, JSON.stringify(o));
});
test('one the simulation sets walking walks: the look is over at once, and no clip comes or goes at a jerk', () => {
  let n = 0; for (let i = 1; i < 60; i++) for (const after of [0.2, 0.6, 1.5]) {
    let at = null, went = null; const R0 = play({ animals: [horned(i, 0, 0)], people: walkTo(20, 5, 1.6), secs: 25 }); if (!R0.looks.length) continue; at = R0.looks[0].from + after; n++;
    const R = play({ animals: [horned(i, 0, 0)], people: walkTo(20, 5, 1.6), secs: at + 4, keep: true, told: (t, [a]) => { if (t >= at) { a.v = 1; a.pose = ST.WANDER; if (went === null) went = t; } } }); assert.ok(R.looks[0].to !== null && R.looks[0].to - went < 0.3, 'still looking ' + (R.looks[0].to - went));
    // (each clip's share of the pose, from a little before the lift to the walk)
    const share = (p) => { const s = {}; for (const c of [p.a, p.b, p.c]) if (c) s[c.clip] = (s[c.clip] || 0) + c.w; return s; }; let was = null; for (let k = Math.round((at - after - 0.3 + 15) / DT); k < R.frames.length; k++) { const s = share(R.frames[k].get(i)); assert.ok(Math.abs(Object.values(s).reduce((x, y) => x + y, 0) - 1) < 1e-6); if (was) for (const c of new Set([...Object.keys(s), ...Object.keys(was)])) assert.ok(Math.abs((s[c] || 0) - (was[c] || 0)) < 0.26, `${i} ${after} ${c} ${was[c]} ${s[c]}`); was = s; }
  } assert.ok(n > 60);
});
test('with nobody there every animal is frame for frame as without all this; and with somebody there, those too far off are', () => {
  const as = (on, people) => play({ animals: herd(10), people, secs: 40, on, keep: true }).frames.map((f) => [...f]); assert.deepEqual(as(true, () => []), as(false, () => [])); assert.deepEqual(as(true, () => [{ x: 0, z: 90 }, null]), as(false, () => []));
});
test('no more look at once than the dial says, and all is as it was when it is turned off', () => {
  const at = (watch) => { const { looks } = play({ animals: herd(16), people: walkTo(30, 3, 3), secs: 40, watch }); return Math.max(...looks.map((l) => looks.filter((o) => o.from <= l.from && (o.to === null || o.to > l.from)).length)); }; assert.ok(at(2) <= 2); assert.ok(at(99) > 2);
  assert.deepEqual(DIALS.looks.values, [0, 3, 99]); const { notice, crowd, looks } = play({ animals: herd(16), people: walkTo(30, 3, 3), secs: 12 }); assert.ok(looks.some((l) => l.to === null)); notice.clear(); for (const d of crowd.drivers.values()) assert.ok(d.cur.end < 1e8);
});
test('looking up tells the simulation nothing: the same animals, step for step, with people walking among them or not; it hears where people are only from a page that said how frightening it is', async () => {
  const { loadLand } = await import('../../ecosystem-rt/island.js?v=34'), { makeSim } = await import('../../ecosystem-rt/sim.js?v=54'), { STRIDE } = await import('../../ecosystem-rt/animals.js?v=41'), L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url)));
  const run = (there) => { const sim = makeSim({ seed: 1 }, { land: L }), crowd = makeCrowd({ info: () => info('Triceratops') }), notice = makeNotice(); let looked = 0; sim.runTo(200); for (let k = 0; k < 400; k++) { sim.runTo(200 + k); const b = sim.pack(), list = sim.animals.map((a, i) => ({ id: b[i * STRIDE + 17], model: 'Triceratops', kind: 'k' + a.k, len: b[i * STRIDE + 5], x: b[i * STRIDE], z: b[i * STRIDE + 1], v: 0, scale: 8, pose: 2, plants: eatsPlants(SPECIES[a.k]) }));
    if (there) { const q = list.find((a) => a.plants); notice.people([{ x: q.x + 4, y: 0, z: q.z }], 0.25); notice.before(0.25, list, crowd.drivers); } const P = crowd.step(0.25, list.map((a) => ({ ...a, state: a.pose, s: 8 }))); if (there) { notice.after(P, 0.25); looked += list.filter((a) => notice.of(a.id)).length; } } return { looked, b: Array.from(sim.pack()) }; };
  const a = run(false), b = run(true); assert.ok(b.looked > 0, 'nobody looked: nothing was tried'); assert.deepEqual(a.b, b.b);
  // (and on the page the people stay on the page, but for minding.js, which has them from here: it sends nothing at all till a page has said how frightening it is. No dice are thrown)
  const src = readFileSync(new URL('../island.js', import.meta.url), 'utf8'); assert.match(src, /people\(list, ways = null\) \{ persons = list \|\| NOBODY; minding\.facing = ways; \}/); assert.ok(![...src.matchAll(/post\(\{[^\n]*?\}\)/g)].some((m) => /persons|people/.test(m[0]))); assert.ok(!/Math\.random|\.rnd\(/.test(readFileSync(new URL('../notice.js', import.meta.url), 'utf8')));
  const { makeMinding } = await import('../minding.js?v=7'), sent = [], M = makeMinding({ L, SPECIES, nameOf: () => '', heightAt: () => 0, post: (m) => sent.push(m), bodyOf: () => null, mouth: () => null }), walk = () => { for (let i = 0; i < 40; i++) M.people([{ x: i, y: 0, z: 0 }, null], 0.25); };
  M.began(); walk(); assert.deepEqual(sent, [], 'nothing was said about how frightening it is, and it was told'); M.api.setting('adventure'); walk(); assert.ok(sent.some((m) => m.people && m.people[0]), 'told from then on'); assert.ok(sent.every((m) => m.type === 'mind'));
});
