// The labs' menus (windows.js, a copy in each lab): the master menu minimises to its bar and opens again, never closes,
// keeps the choice with the places, and the button is not a drag handle. Run on every copy in the labs folder.
//   nice -n 10 node --test labs/erosion/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

// (just enough of a page for windows.js: elements, their boxes, the tab's storage, the next frame)
class El extends EventTarget {
  constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.children = []; this.style = {}; this.attrs = {}; this.hidden = false; this.cls = new Set(); this.dataset = {}; this.textContent = ''; this.title = ''; }
  set className(v) { this.cls = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get className() { return [...this.cls].join(' '); }
  get classList() { const c = this.cls; return { add: (k) => c.add(k), remove: (k) => c.delete(k), contains: (k) => c.has(k), toggle: (k, on = !c.has(k)) => (on ? c.add(k) : c.delete(k), on) }; }
  set innerHTML(_) { /* (the bar's grip and title: not needed here) */ }
  append(...k) { for (const x of k) { x.parent = this; this.children.push(x); } }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k]; }
  contains(x) { for (; x; x = x.parent) if (x === this) return true; return false; }
  setPointerCapture() {}
  get offsetWidth() { return this.cls.has('cm') ? (this.cls.has('cm-small') ? 90 : 236) : 340; }
  get offsetHeight() { return this.cls.has('cm') ? (this.cls.has('cm-small') ? 30 : 140) : 300; }
  getBoundingClientRect() { const l = parseFloat(this.style.left) || 0, t = parseFloat(this.style.top) || 0; return { left: l, top: t, right: l + this.offsetWidth, bottom: t + this.offsetHeight, width: this.offsetWidth, height: this.offsetHeight }; }
}
const frames = [], kept = new Map();
Object.assign(globalThis, {
  innerWidth: 400, innerHeight: 800, addEventListener() {}, getSelection: () => null,
  requestAnimationFrame: (f) => frames.push(f),
  sessionStorage: { getItem: (k) => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => kept.set(k, String(v)) },
  document: { createElement: (t) => new El(t), body: new El('body'), documentElement: new El('html') },
});
const tick = () => { while (frames.length) frames.shift()(); };
const ev = (type, target, o = {}) => { const e = Object.assign(new Event(type, { cancelable: true }), { pointerId: 1, button: 0, clientX: 200, clientY: 100, ...o }); Object.defineProperty(e, 'target', { value: target }); return e; };

for (const lab of ['sky', 'erosion', 'ecosystem', 'flora', 'ecosystem-rt', 'waterwheel', 'fire']) {
  test(lab + ': the master menu minimises to its bar and opens again, the choice kept; windows stay open', async () => {
    const { makeMenus } = await import('../../' + lab + '/windows.js');
    const store = 't.' + lab, items = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }];
    const M = makeMenus({ items, store }); tick();
    const bar = M.master.children[0], mini = bar.children.find((c) => c.className === 'cm-min');
    assert.ok(mini, 'a minimise button in the bar');
    assert.equal(mini.title, 'Shrink this menu to its bar'); assert.equal(mini.getAttribute('aria-expanded'), 'true');
    M.open('a', true);
    const right = M.master.getBoundingClientRect().right;
    mini.onclick();
    assert.ok(M.master.classList.contains('cm-small') && M.isSmall());
    assert.equal(mini.title, 'Open this menu'); assert.equal(mini.getAttribute('aria-expanded'), 'false');
    assert.ok(M.isOpen('a'), 'the open window stays open');
    assert.equal(M.master.getBoundingClientRect().right, right, 'its right edge stays where it was');
    assert.equal(JSON.parse(kept.get(store)).small, true, 'kept with the places');
    // (a press on the button does not drag the menu)
    const at = M.master.getBoundingClientRect();
    bar.dispatchEvent(ev('pointerdown', mini)); bar.dispatchEvent(ev('pointermove', bar, { clientX: 20, clientY: 400 })); bar.dispatchEvent(ev('pointerup', bar));
    assert.deepEqual(M.master.getBoundingClientRect(), at);
    // (the bar still drags it, small)
    bar.dispatchEvent(ev('pointerdown', bar)); bar.dispatchEvent(ev('pointermove', bar, { clientX: 150, clientY: 300 })); bar.dispatchEvent(ev('pointerup', bar));
    assert.notDeepEqual(M.master.getBoundingClientRect(), at);
    // (the page opened again in this tab: small as it was left; pressed, open again)
    const N = makeMenus({ items, store }); tick();
    assert.ok(N.isSmall() && N.master.classList.contains('cm-small'));
    N.master.children[0].children.find((c) => c.className === 'cm-min').onclick();
    assert.ok(!N.isSmall()); assert.equal(JSON.parse(kept.get(store)).small, false);
    // (a lab's hover tips take the title into data-tip: the description follows it there)
    const nb = N.master.children[0].children.find((c) => c.className === 'cm-min');
    nb.dataset.tip = nb.title; nb.title = ''; nb.onclick();
    assert.equal(nb.dataset.tip, 'Open this menu'); assert.equal(nb.title, '');
  });
}
