// The page of settings: what it keeps and hands on (src/settings.js), where everything on it lies (src/setpage.js places), the tools on the screen (src/toolbar.js), and the light that goes over
// when somebody makes it friendly in the middle of a night (src/scare.js makeLight).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { openSettings, KEY, LOUD, TURN, BEGIN } from '../src/settings.js'; import { makeLight, shownHour, OVER, DAY } from '../src/scare.js';

const shelf = (full = false) => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem(k, v) { if (full) throw new Error('full'); m.set(k, String(v)); }, removeItem: (k) => m.delete(k) }; };
const on = (s) => { Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: s }); return s; };
test('to begin with nothing is different from how the game was; what is set is kept, at once, and told', () => {
  const s = on(shelf()), A = openSettings(), heard = []; assert.equal(A.loud, 1); const q = { dx: 3, dy: -2 }; assert.equal(A.turned(q), q); assert.equal(A.bar, false, 'the tools are only in the pack'); assert.equal(s.m.size, 0); A.on((k, v) => heard.push([k, v]));
  A.set('sound', 2); A.set('turn', 4); A.set('over', true); A.set('bar', true); A.set('bar', true); assert.deepEqual(heard, [['sound', 2], ['turn', 4], ['over', true], ['bar', true]]); const B = openSettings(); assert.equal(B.loud, LOUD[2]); assert.deepEqual(B.turned(q), { dx: 3 * TURN[4], dy: 2 * TURN[4] }); assert.equal(B.bar, true); B.set('sound', 0); assert.equal(openSettings().loud, 0);
});
test('the steps go from off, and from slow, up', () => { for (const L of [LOUD, TURN]) for (let i = 1; i < L.length; i++) assert.ok(L[i] > L[i - 1]); assert.equal(LOUD[0], 0); assert.equal(LOUD[BEGIN.sound], 1); assert.equal(TURN[BEGIN.turn], 1); });
test('nonsense kept, or a browser that keeps nothing, never stops it', () => {
  const s = on(shelf()); for (const bad of ['{', '7', 'null', '[]', '{"sound":"loud","turn":99,"over":1,"bar":"yes"}']) { s.m.set(KEY, bad); const A = openSettings(); assert.ok(LOUD.includes(A.loud), bad); assert.ok(A.turn < TURN.length); assert.equal(A.over, false); assert.equal(A.bar, false); } s.m.set(KEY, '{"later":5}'); openSettings().set('sound', 1); assert.equal(JSON.parse(s.m.get(KEY)).later, 5, 'what a newer build keeps stays');
  on(shelf(true)); const A = openSettings(); A.set('sound', 0); assert.equal(A.loud, 0); Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } }); assert.equal(openSettings().loud, 1); delete globalThis.localStorage; assert.equal(openSettings().loud, 1);
});
test('made friendly in the middle of the night it is day a few seconds later, without a jump and the short way round; and back again as well', () => {
  for (const hour of [20, 23, 0.5, 3, 5.5]) { const L = makeLight(); assert.equal(L('scary', hour, 0.016), hour, 'nothing holds it'); let was = hour, n = 0; for (let t = 0; t < OVER + 0.1; t += 0.05) { const h = L('friendly', hour, 0.05), d = Math.abs(((h - was + 36) % 24) - 12); assert.ok(d < 0.5, `${hour}: ${was} to ${h}`); was = h; n++; } assert.ok(was >= DAY.middle - DAY.swing && was <= DAY.middle + DAY.swing); assert.equal(was, shownHour('friendly', hour));
    let k = 0; while (L('adventure', hour, 0.05) !== hour) assert.ok(++k < 200); }
  const L = makeLight(); assert.equal(L('friendly', 23, 0), shownHour('friendly', 23), 'a game that opens friendly is day from the first picture');
});
// (the page's and the bar's own files ask for three.js and a page: only their plain parts are read here)
const src = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), cut = (s, a) => { const i = s.indexOf(a); let d = 0, j = s.indexOf('{', i); for (const st = j; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && !--d) break; } return s.slice(i, j + 1); };
test('on the page nothing lies over anything else, all of it inside the frame, and a thumb can hit each line', () => {
  const s = src('setpage.js'), a = s.indexOf('export function places('), b = s.indexOf('\n}\n', a), make = new Function('TALL', 'WIDE', s.slice(a, b + 3).replace('export ', '') + '; return places;')([424, 640], [712, 432]);
  for (const tall of [false, true]) for (const touch of [false, true]) { const Q = make(tall, touch), [w, h] = Q.size, L = Object.entries(Q).filter(([k]) => k !== 'size'); for (const [k, q] of L) { assert.ok(q.x >= 0 && q.y >= 0 && q.x + q.w <= w && q.y + q.h <= h && q.h > 0, `${k} inside, ${tall} ${touch}`); if (touch && !['said', 'keys', 'shut'].includes(k)) assert.ok(q.h >= 46, k + ' thumb high'); }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const [m, p] = L[i], [n, q] = L[j]; assert.ok(p.x + p.w <= q.x + 0.01 || q.x + q.w <= p.x + 0.01 || p.y + p.h <= q.y + 0.01 || q.y + q.h <= p.y + 0.01, `${m} over ${n}, ${tall ? 'upright' : 'wide'} ${touch ? 'thumb' : 'mouse'}`); } assert.ok(Q.keys.h >= (touch ? 60 : 84), `room for the keys: ${Q.keys.h}`); }
});
test('the tools lie in the middle of the lower edge, or beside the small map and the round buttons where the window is narrow', () => {
  const s = src('toolbar.js'), a = s.indexOf('export const BAR'), b = s.indexOf('export function makeToolbar'), { barAt, BAR } = new Function(s.slice(a, b).replace(/export /g, '') + '; return { barAt, BAR };')();
  for (const W of [360, 412, 600, 760, 1024, 1920]) for (const touch of [false, true]) for (let n = 1; n <= 5; n++) { const x = barAt(n, W, { touch }), half = n * BAR.cell / 2; if (W >= 1024) assert.equal(x, 0); if (2 * half < W - (touch ? BAR.buttons + 10 : BAR.map + 10)) { assert.ok(x + half <= W / 2 - (touch ? BAR.buttons : 10) + 0.01, `${W} ${touch} ${n}`); assert.ok(x - half >= -W / 2 + (touch ? 10 : BAR.map) - 0.01, `${W} ${touch} ${n} left`); } }
});
test('the page of settings is the last of the systems: Escape is everybody else\'s first', async () => { const { LIST } = await import('../src/systems.js'); assert.equal(LIST.at(-1)[0], 'settings'); });
test('what is always there says `page` only while a page is up (gather.js more): your animals\' own page once stood there for good, and the small map, a phone\'s bag and Escape were gone', () => {
  const pushed = ['tame.js', 'stations.js', 'home.js', 'powerboard.js', 'craft.js', 'ore.js', 'crank.js']; for (const f of pushed) { const s = src(f); assert.ok(!/\bS\.page = /.test(s) || !/more\.push\(S\)/.test(s), f); } assert.match(src('stations.js'), /get page\(\) \{ return !!/);
});
