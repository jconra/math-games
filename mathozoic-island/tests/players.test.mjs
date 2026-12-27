// The saves of a family: each child's island beside the others', none ever written over, whatever is in the browser (src/save.js, shared/players.js).
import test from 'node:test'; import assert from 'node:assert/strict';
import { RULES } from '../src/rules.js';
import { openSave, KEY } from '../src/save.js';

const shelf = (full = false) => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem(k, v) { if (full) throw new Error('full'); m.set(k, String(v)); }, removeItem: (k) => m.delete(k) }; };
const on = (s) => { Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: s }); return s; }, quiet = (fn) => { const w = console.warn; console.warn = () => {}; try { return fn(); } finally { console.warn = w; } };
const land = (day = 1, scare = 'adventure') => ({ inv: [['axe', 1], ['wood', day]], hand: null, vital: { health: 100, drink: 80, food: 80 }, at: { x: 10 * day, y: 1, z: 2, heading: 0, yaw: 0, own: false }, place: 0, day, hour: 9, math: true, scare, door: true, lying: [], begun: [], world: { v: 1, trees: [[day, 0]] } });
const raw = (s) => JSON.parse(s.m.get(KEY)).riders;
// (a clock that goes on by a second each time it is asked, so that "played last" is never a tie)
let now = 1e12; Date.now = () => (now += 1000);
// somebody begins a new game and plays till it is saved
const begins = (name, day, scare) => { const B = openSave({ rules: RULES, fresh: true }); B.who = { me: { ...B.who.me, name }, partner: B.who.partner }; assert.equal(B.island, null); assert.equal(B.write(land(day, scare)), true); return B; };

test('nobody yet: a new game, and nothing is written till it is saved', () => { const s = on(shelf()), B = openSave({ rules: RULES }); assert.equal(B.island, null); assert.deepEqual(B.games, []); assert.equal(B.full, false); assert.equal(s.m.size, 0); });
test('one: it is there again, as the one there is', () => { on(shelf()); const A = begins('Ada', 3, 'friendly'), B = openSave({ rules: RULES }); assert.equal(B.games.length, 1); assert.equal(B.player.id, A.player.id); assert.equal(B.island.day, 3); assert.equal(B.games[0].name, 'Ada'); assert.equal(B.games[0].day, 3); assert.equal(B.games[0].scare, 'friendly'); assert.equal(B.player.name, 'Ada'); });
test('two: the second child\'s new game leaves the first one\'s island as it was; the one played last is first, and either can be gone back to', () => {
  const s = on(shelf()), A = begins('Ada', 5), was = JSON.stringify(raw(s)[0]), B = begins('Ben', 1); assert.notEqual(A.player.id, B.player.id); assert.equal(raw(s).length, 2); assert.equal(JSON.stringify(raw(s)[0]), was, 'not a letter of it changed');
  for (let i = 0; i < 5; i++) B.write(land(2 + i)); assert.equal(raw(s).length, 2); assert.equal(JSON.stringify(raw(s)[0]), was);
  let O = openSave({ rules: RULES }); assert.deepEqual(O.games.map((g) => g.name), ['Ben', 'Ada']); assert.equal(O.island.day, 6); O = openSave({ rules: RULES, id: A.player.id }); assert.equal(O.island.day, 5); assert.equal(O.who.me.name, 'Ada'); assert.deepEqual(O.games.map((g) => g.name), ['Ben', 'Ada'], 'choosing somebody changes nothing till they have played');
  O.write(land(6)); assert.deepEqual(openSave({ rules: RULES }).games.map((g) => [g.name, g.day]), [['Ada', 6], ['Ben', 6]]); assert.equal(openSave({ rules: RULES, id: 'nobody' }).player.id, A.player.id, 'somebody who is not there: the one played last');
});
test('two of one name are two', () => { const s = on(shelf()), A = begins('Sam', 2), B = begins('Sam', 7); assert.equal(raw(s).length, 2); assert.equal(openSave({ rules: RULES, id: A.player.id }).island.day, 2); assert.equal(openSave({ rules: RULES, id: B.player.id }).island.day, 7); });
test('each has math of their own', () => { on(shelf()); const A = begins('Ada', 2); A.player.levels = { tree: { x: 1 } }; A.write(land(2)); const B = begins('Ben', 1); assert.equal(B.player.levels, undefined); B.player.levels = { tree: { x: 9 } }; B.write(land(1)); assert.deepEqual(openSave({ rules: RULES, id: A.player.id }).player.levels, { tree: { x: 1 } }); });
test('six: as many as are kept, and it says so; one given up is gone and only that one, and there is room again', () => {
  const s = on(shelf()), all = 'ABCDEF'.split('').map((n, i) => begins(n, i + 1)); let B = openSave({ rules: RULES }); assert.equal(B.games.length, 6); assert.equal(B.full, true); const before = raw(s).filter((p) => p.name !== 'C').map((p) => JSON.stringify(p));
  assert.equal(B.giveUp('nobody'), false); assert.equal(raw(s).length, 6); assert.equal(B.giveUp(all[2].player.id), true); assert.equal(B.full, false); assert.deepEqual(B.games.map((g) => g.name), ['F', 'E', 'D', 'B', 'A']); assert.deepEqual(raw(s).map((p) => JSON.stringify(p)), before); assert.equal(B.giveUp(all[2].player.id), false, 'only once');
  begins('G', 1); assert.equal(openSave({ rules: RULES }).full, true);
});
test('seven, by an address that asks for a new one all the same: every one of them is still there', () => { const s = on(shelf()); 'ABCDEFG'.split('').forEach((n, i) => begins(n, i + 1)); const B = openSave({ rules: RULES }); assert.equal(raw(s).length, 7); assert.equal(B.games.length, 7); assert.equal(B.full, true); B.write(land(9)); assert.equal(raw(s).length, 7); });
test('one of them damaged: the others open, it is kept as it is and never written over, and nobody gets its math', () => {
  const s = on(shelf()); begins('Ada', 4); const B = begins('Ben', 2), blob = JSON.parse(s.m.get(KEY)); blob.riders[1].island = { inv: 'x' }; blob.riders[1].levels = { tree: 9 }; blob.riders.push(null, 7); s.m.set(KEY, JSON.stringify(blob));
  const O = openSave({ rules: RULES }); assert.deepEqual(O.games.map((g) => g.name), ['Ada']); assert.equal(O.island.day, 4); const N = openSave({ rules: RULES, fresh: true }); assert.equal(N.player.levels, undefined); assert.notEqual(N.player.id, B.player.id); N.write(land(1)); assert.deepEqual(raw(s).find((p) => p && p.id === B.player.id).island, { inv: 'x' });
});
test('all of it damaged: put by under a name of its own, and a new game begins', () => quiet(() => { const s = on(shelf()); s.m.set(KEY, '{"riders":[{"id"'); const B = openSave({ rules: RULES }); assert.equal(B.island, null); assert.ok(s.m.get(KEY + '.broken')); assert.equal(B.write(land(1)), true); assert.equal(openSave({ rules: RULES }).games.length, 1); }));
test('from before there were several: the one player there was is the first of them, with their island, body and day', () => {
  const s = on(shelf()); s.m.set(KEY, JSON.stringify({ version: 1, riders: [{ id: 'r1', name: 'Player', look: { you: 'woman' }, made: 1, last: 2, age: null, levels: { tree: { x: 2 } }, island: { ...land(4), scare: undefined } }] }));
  const B = openSave({ rules: RULES }); assert.equal(B.island.day, 4); assert.equal(B.you, 'woman'); assert.equal(B.games.length, 1); assert.equal(B.games[0].scare, null); assert.ok(B.games[0].name); begins('Ben', 1); const O = openSave({ rules: RULES, id: 'r1' }); assert.equal(O.island.day, 4); assert.equal(O.you, 'woman'); assert.deepEqual(O.player.levels, { tree: { x: 2 } });
});
test('a browser that keeps nothing: it is played all the same, and it is said', () => quiet(() => {
  on(shelf(true)); let B = openSave({ rules: RULES }); assert.equal(B.write(land(1)), false); assert.equal(B.works, false); assert.deepEqual(B.games, []); assert.equal(B.giveUp('x'), false);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } }); B = openSave({ rules: RULES, fresh: true }); assert.equal(B.island, null); assert.equal(B.write(land(1)), false); assert.equal(B.full, false); delete globalThis.localStorage; B = openSave({ rules: RULES, id: 'r1' }); assert.ok(B.player); assert.equal(B.island, null);
}));
test('names in any letters, and long ones, are kept', () => { on(shelf()); for (const n of ['Zoë', 'Łukasz', 'Анна', '李雷', "D'Arcy"]) { const A = begins(n, 1); assert.equal(openSave({ rules: RULES, id: A.player.id }).games.find((g) => g.id === A.player.id).name, n); } });

// ── the slide ──
import { backFor, BACK, SLIDES } from '../src/slides.js'; import { placesFor, paintGames } from '../src/gamespaint.js'; import { makeDeck } from '../src/deck.js'; import { spotNear, roomFor } from '../src/stops.js';
const games = (n, name = 'Ada') => Array.from({ length: n }, (_, i) => ({ id: 'k' + i, name: i ? 'Ben ' + i : name, day: i + 1, scare: ['friendly', 'adventure', 'scary', null][i % 4], me: { id: 'sam', name, head: 't2', hair: 'crop', tone: null }, partner: { id: 'mara', name: 'Mara', head: 't3', hair: 'ponytail', tone: null } }));
test('one game: the slide as the game\'s maker chose it; several: a card for each, the going after it, and a new one last', () => {
  assert.deepEqual(backFor(games(1)), BACK); const S = backFor(games(3)); assert.equal(S.length, 2); assert.equal(S[1], BACK[1]); assert.deepEqual(S[0].choices.map((c) => c.value), ['k0', 'k1', 'k2', 'new']); const D = makeDeck({ slides: S, had: { go: 'k0' } }); assert.equal(D.lit, 0); D.point(2); assert.equal(D.chosen.go, 'k2'); assert.equal(backFor(games(9))[0].choices.length, 8);
  // (one given up while it is up: the same show goes on with those left)
  S.splice(0, S.length, ...backFor(games(1))); D.chosen.go = 'on'; assert.equal(D.choices.length, 2); assert.equal(D.lit, 0); assert.equal(BACK.length, 2);
});
test('the cards: on the sheet, none over another, the new one smaller than any', () => { for (let n = 2; n <= 7; n++) { const P = placesFor(n); assert.equal(P.length, n + 1); for (const p of P) assert.ok(p.x >= 40 && p.x + p.w <= 1561 && p.y >= 110 && p.y + p.h <= 680, `${n}`); for (let i = 0; i <= n; i++) for (let j = i + 1; j <= n; j++) { const a = P[i], b = P[j]; assert.ok(a.x + a.w <= b.x || a.y + a.h <= b.y || b.x + b.w <= a.x, `${n}: ${i} over ${j}`); } assert.ok(P[n].w * P[n].h < P[0].w * P[0].h * 0.75); assert.ok(P.cols <= 4); } });
// (a pen that only remembers what was written)
const pen = () => { const said = [], g = new Proxy({ font: '', measureText: (s) => ({ width: s.length * 0.5 * (+/(\d+(\.\d+)?)px/.exec(g.font)?.[1] || 40) }) }, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }); return { g, said, areas: [], tools() { const text = (s, x, y, px, o = {}) => said.push({ s, x, y, px, o }); return { g, L: { ink: '', soft: '', line: '', hot: '', card: '', cardOn: '' }, LOOKS: { B: {} }, text, fits: (l, px, wide) => { g.font = px + 'px'; const m = Math.max(...l.map((s) => g.measureText(s).width)); return m > wide ? px * wide / m : px; }, area: (k, x, y, w, h) => this.areas.push({ k, x, y, w, h }), W: 1600, H: 800 }; } }; };
globalThis.Path2D ||= class { moveTo() {} lineTo() {} closePath() {} };
test('every card can be pressed, and its x before it; the question takes the card\'s place, with a way out; a full shelf says so', () => {
  for (const n of [2, 3, 6, 7]) { const S = backFor(games(n), n >= 6)[0]; let K = pen(); paintGames(K.tools(), S, { lit: 0, games: { sure: null, says: false, picture: () => null } }); const at = (a) => K.areas.find((q) => a[0] >= q.x && a[0] <= q.x + q.w && a[1] >= q.y && a[1] <= q.y + q.h)?.k, P = placesFor(n); for (let i = 0; i < n; i++) { assert.equal(at([P[i].x + P[i].w * 0.3, P[i].y + P[i].h * 0.6]), i); assert.deepEqual(at([P[i].x + P[i].w - 40, P[i].y + 40]), { x: 'k' + i }); } assert.equal(at([P[n].x + 40, P[n].y + 90]), n); for (const w of ['Ada', 'Day 1', 'New game']) assert.ok(K.said.some((q) => q.s === w), `${n} ${w}`); assert.equal(K.said.some((q) => q.s === 'Six are kept.'), n >= 6);
    K = pen(); paintGames(K.tools(), S, { lit: 1, games: { sure: { id: 'k1', lit: 'keep' }, says: false, picture: () => null } }); assert.ok(K.areas.some((q) => q.k.give === 'k1') && K.areas.some((q) => q.k.keep === 'k1')); assert.ok(!K.areas.some((q) => q.k === 1), 'the island is not opened by a slip'); assert.ok(K.said.some((q) => q.s === "Ben 1's island?")); }
});
// (as the page does it: games from real saves, their faces asked for from the real pictures. Two games kept used to stop the start: the slide asked for a look that no save has)
test('two children with real saves: the slide finds the face of each and of who goes with them', async () => {
  const s = on(shelf()), asked = []; begins('Ada', 3, 'friendly'); const B = openSave({ rules: RULES, fresh: true }), { tidyTwo } = await import('../src/cast.js'), T = tidyTwo(null, null, RULES.who); B.who = { me: { ...T.partner, name: 'Ben', tone: 5 }, partner: T.me }; assert.equal(B.write(land(7, 'scary')), true);
  globalThis.Image = class { set src(v) { asked.push(v.split('/').at(-1)); } }; globalThis.document = { createElement: () => ({ getContext: () => ({}) }) }; const { makePictures } = await import('../src/pictures.js'), pics = makePictures(), G = openSave({ rules: RULES }).games; assert.equal(G.length, 2); assert.equal(s.m.size, 1);
  for (const sure of [null, { id: G[1].id, lit: 'keep' }]) { const K = pen(); paintGames(K.tools(), backFor(G)[0], { lit: 0, games: { sure, says: false, picture: pics.get } }); for (const w of sure ? ['Ben'] : ['Ada', 'Ben', 'with ' + G[0].partner.name]) assert.ok(K.said.some((q) => q.s === w), w); }
  assert.deepEqual([...new Set(asked)].sort(), ['all.webp', `${T.partner.id}_${T.partner.head}.webp`]);
});
// ── a game saved in the control room ── (a chair's seat is a floor with room over it: your partner stood in it)
test('whoever is put down indoors stands on the floor, never on a chair or a desk', () => {
  const chair = (x, z) => Math.hypot(x - 1, z) < 0.35, W = { near: () => [], floorAt: (x, z, top) => (chair(x, z) && top > 0.5 ? 0.5 : 0), free: () => true }, land = { heightAt: () => -3, waterDepthAt: () => 0 }, ok = roomFor(W, land, 0); assert.equal(ok(1, 0), false); assert.equal(ok(0, 0), true); const q = spotNear(1, 0, ok); assert.ok(!chair(...q)); assert.ok(Math.hypot(q[0] - 1, q[1]) < 0.9);
});
