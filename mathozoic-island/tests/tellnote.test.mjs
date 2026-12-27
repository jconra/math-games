// The notes a child or a parent writes (src/tellus.js), played through on a page of paper: a note that did not go out stays in its box and says so; a note begun at one question is never sent as another's; and what the
// switch says it sends is all that is sent.
import test from 'node:test'; import assert from 'node:assert/strict';

// ── a page of paper: as much of a document as the note boxes touch ──
function el(tag, attrs = {}) {
  const on = {}, E = { tag, attrs, dataset: {}, style: {}, kids: [], value: '', hidden: false, isConnected: true, textContent: '', className: attrs.class || '', get placeholder() { return attrs.placeholder || ''; }, get selectionEnd() { return E.value.length; },
    classList: { add() {}, remove() {}, contains: () => false }, setAttribute(k, v) { attrs[k] = v; }, getAttribute: (k) => attrs[k] ?? null, append(...L) { E.kids.push(...L); }, remove() {}, focus() { document.activeElement = E; E.fire('focus'); }, blur() { if (document.activeElement === E) document.activeElement = null; E.fire('blur'); },
    addEventListener(t, f) { (on[t] ||= []).push(f); }, fire(t) { for (const f of on[t] || []) f({ stopPropagation() {}, preventDefault() {} }); }, click() { E.fire('click'); }, types(s) { E.value = s; E.fire('input'); },
    set innerHTML(h) { E.kids = [...h.matchAll(/<(\w+)([^>]*)>([^<]*)/g)].map(([, t, a, text]) => { const k = el(t, Object.fromEntries([...a.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]))); k.textContent = text.trim(); return k; }); },
    querySelectorAll: (q) => { const is = (k) => (q[0] === '.' ? k.className.split(' ').includes(q.slice(1)) : q[0] === '[' ? q.slice(1, -1) in k.attrs : k.tag === q); return E.kids.filter(is); }, querySelector: (q) => E.querySelectorAll(q)[0] || null };
  return E;
}
const sentOut = [], net = { up: true };
Object.assign(globalThis, { /* (the module's own clock would keep this file from ever ending) */ setInterval: () => 0, window: globalThis, addEventListener() {}, innerWidth: 1280, innerHeight: 720, location: { hostname: 'math-games.jconra.com', search: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, MutationObserver: class { observe() {} }, fetch: (url, o) => { sentOut.push(JSON.parse(o.body)); return Promise.resolve({ ok: true }); },
  document: { body: el('body'), head: el('head'), activeElement: null, hidden: false, createElement: (t) => el(t), getElementById: () => ({}), querySelector: () => null, addEventListener() {} } });
Object.defineProperty(globalThis, 'navigator', { value: { get onLine() { return net.up; }, webdriver: false }, configurable: true });
const { make, SENDS } = await import('../src/tellus.js'), { tellPlaces } = await import('../src/setplaces.js'), { wrap } = await import('../../labs/holo-ui/type.js?v=3'), { store } = await import('../../labs/holo-ui/logic.js?v=9'), { asked } = await import('./allasked.mjs'), { SHARE_LINE } = await import('../../mathwood-valley/src/ui/flag.js');

const Q = asked().filter((a) => a.where === 'a building' || a.where === 'feeding'), one = Q[0].q, two = Q.at(-1).q; assert.notEqual(one.lines[0], two.lines[0]);
async function game() {
  const card = {}, ask = { q: null, picked: [], isOpen: false, helping: true, touch: false, card }, inv = store(40, 12); let heard = 0;
  const G = { carry: { inv, needs: { day: 2 } }, gather: { ask, math: true }, me: { pos: { x: 0, z: 0 } }, had: null, of: {}, who: { me: { name: 'Robin' } }, isle: { tame: { list: () => [] } }, player: { id: 'p', levels: {} }, scare: () => 'friendly', indoors: () => false, saved() {}, sounds: { play() { heard++; } } }, T = await make(G);
  const box = () => document.body.kids.filter((f) => f.querySelector('textarea')).at(-1); return { G, T, ask, box, get heard() { return heard; } };
}
const notes = () => sentOut.filter((p) => p.kind === 'question').map((p) => p.data);

test('a note on a question goes with the question it was begun at, and never with another: at the next card the box is empty', async () => {
  sentOut.length = 0; const g = await game(), { ask } = g; ask.q = one; ask.tell.act({ act: 'tell' }); g.box().querySelector('textarea').types('i dont get it'); ask.tell.act({ act: 'untell' }); ask.tell.act({ act: 'tell' }); assert.equal(g.box().querySelector('textarea').value, 'i dont get it', 'put away and opened again at the same card: still there');
  ask.tell.fold(); ask.q = two; ask.tell.act({ act: 'tell' }); assert.equal(g.box().querySelector('textarea').value, ''); g.box().querySelector('textarea').types('what is a pound'); ask.tell.act({ act: 'send' });
  assert.equal(notes().length, 1); assert.equal(notes()[0].note, 'what is a pound'); assert.ok(JSON.stringify(notes()[0]).includes(JSON.stringify(two.lines[0]).slice(1, -1)), 'with the question on the card'); assert.ok(!JSON.stringify(notes()[0]).includes(JSON.stringify(one.lines[0]).slice(1, -1)));
});
test('answered while it is written: it is still about the question it was begun at', async () => { sentOut.length = 0; const g = await game(), { ask } = g; ask.q = one; ask.tell.act({ act: 'tell' }); g.box().querySelector('textarea').types('hard'); ask.q = null; ask.tell.act({ act: 'send' }); assert.equal(notes().length, 1); assert.ok(JSON.stringify(notes()[0]).includes(JSON.stringify(one.lines[0]).slice(1, -1))); });
test('no connection: nothing is said to be sent, the words stay in the box, and with the connection back they go', async () => {
  sentOut.length = 0; const g = await game(), { ask } = g; ask.q = one; ask.tell.act({ act: 'tell' }); const a = g.box().querySelector('textarea'); a.types('too many words'); net.up = false; ask.tell.act({ act: 'send' }); assert.equal(sentOut.length, 0); assert.equal(a.value, 'too many words'); assert.equal(g.heard, 0); net.up = true; ask.tell.act({ act: 'send' }); assert.equal(a.value, ''); assert.equal(notes()[0].note, 'too many words'); assert.equal(g.heard, 1);
  g.T.opened(true); const f = g.box(), t = f.querySelector('textarea'), says = f.querySelector('.bmfb-what'); assert.notEqual(t, a); t.types('We like the Triceratops'); net.up = false; f.querySelector('[data-bmfb-send]').click(); assert.equal(t.value, 'We like the Triceratops'); assert.match(says.textContent, /No connection/); assert.ok(!/thank/i.test(says.textContent));
  net.up = true; f.querySelector('[data-bmfb-send]').click(); assert.equal(t.value, ''); assert.match(says.textContent, /thank/i); assert.equal(sentOut.filter((p) => p.kind === 'tell').at(-1).data.text, 'We like the Triceratops');
});
test('the switch says all that is sent, and it fits where it is written', () => {
  assert.ok(SHARE_LINE.endsWith(' No names.')); assert.ok(SENDS.startsWith(SHARE_LINE.replace(' No names.', '')) && SENDS.endsWith(' No names.') && SENDS.length > SHARE_LINE.length); for (const w of ['made', 'built', 'tamed', 'hatched']) assert.ok(SENDS.includes(w), w);
  for (const tall of [false, true]) for (const touch of [false, true]) { const q = tellPlaces(tall, touch).about; assert.ok(wrap(SENDS, 10.5, q.w).length * 17.5 <= q.h, `${tall ? 'upright' : 'wide'} ${touch ? 'thumb' : 'mouse'}`); }
});
