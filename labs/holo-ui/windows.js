// THE HOLOGRAM UI LAB'S MENUS (a copy of the Wormhole Lab's windows.js), on the Crew Lab's design (the game's maker, 2026-11-11: "a small menu that lists out the
// different categories of controls ... can be dragged around, but never be dismissed, since it is the master menu ...
// When one of those buttons is pressed, then it opens that menu, which should be roughly rectangular, and can be dragged
// around the screen by its top bar, and dismissed with an X in the top-right"). A copy of the Sky Lab's, so this lab needs nothing from
// either game.
//   THE MASTER MENU: small buttons, one a window; dragged by its top bar; never closes.
//     The button at the right of its bar minimises it to the bar alone and opens it again (kept with the places).
//   A WINDOW: dragged by its top bar, closed by its X (or Esc, the one in front); its inside wraps and scrolls up and
//   down only, never sideways. Where each is and which are open is kept for this browser tab.
//   NOTHING COVERS ANYTHING BY ITSELF (this lab's own): the menu stands clear of the lab's strip, and a window opens in the first
//     free place beside the strip, the menu and the windows already open (freeSpot); where there is none, or on a phone, the
//     oldest window makes room. What a person has dragged stays where they put it.
//   const M = makeMenus({ items: [{ id, label, title }], store, onOpen(id, on), strip: () => the strip's element })
//   M.body(id), M.open(id, on), M.isOpen(id), M.tidy()
const W0 = 340, GAP = 8, FOOT = 34, LEAST = 200;           // (FOOT: the status line's height at the bottom; LEAST: a window lower than this scrolls too much to use)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const hits = (a, b) => a.x < b.x + b.w + GAP - 1 && b.x < a.x + a.w + GAP - 1 && a.y < b.y + b.h + GAP - 1 && b.y < a.y + a.h + GAP - 1;
// a free place for a window w wide and h high on a screen W x H, clear of the boxes `others` ({ x, y, w, h }), as near the top left as
// there is: { x, y, h: how high it may be there }, lower than it would like if it must (never under `least`), or null
export function freeSpot(w, h, others, W, H, least = LEAST) {
  const xs = [GAP, ...others.map((o) => o.x + o.w + GAP), W - w - GAP].filter((x) => x >= 0 && x + w <= W), ys = [GAP, ...others.map((o) => o.y + o.h + GAP)].filter((y) => y >= 0 && y < H);
  const near = (q) => q.x + 2 * q.y; let good = null, best = null;
  for (const y of ys) for (const x of xs) {
    if (others.some((o) => hits({ x, y, w, h: 1 }, o))) continue;
    const under = Math.min(H, ...others.filter((o) => o.y > y && x < o.x + o.w + GAP - 1 && o.x < x + w + GAP - 1).map((o) => o.y - GAP)), room = under - y;
    const q = { x, y, h: room }; if (room >= h) { if (!good || near(q) < near(good)) good = q; } else if (room >= least && (!best || room > best.h || (room === best.h && near(q) < near(best)))) best = q;
  }
  return good || best;
}
export function makeMenus({ items, store = 'holouilab.windows.v1', onOpen = () => {}, title = 'Menu', strip = () => null }) {
  let kept = {};
  try { kept = JSON.parse(sessionStorage.getItem(store) || '{}') || {}; } catch (_) { kept = {}; }
  const wins = new Map(), order = [];
  let z = 20;
  const master = document.createElement('nav');
  master.className = 'cm'; master.setAttribute('aria-label', title);
  const mbar = document.createElement('div'); mbar.className = 'cm-bar'; mbar.title = 'Drag me anywhere';
  mbar.innerHTML = '<span class="cm-grip" aria-hidden="true">⠿</span><span>' + title + '</span>';
  // (the master menu MINIMISES, never closes (the game's maker, 2026-12-06: "a master menu ... which can be minimized, but
  // never closed"): the button at the right of its bar shrinks it to the bar alone and opens it again; kept with the places)
  const mini = document.createElement('button'); mini.type = 'button'; mini.className = 'cm-min'; mbar.append(mini);
  let small = false;
  const list = document.createElement('div'); list.className = 'cm-items';
  const btn = {};
  for (const it of items) {
    const b = document.createElement('button'); b.className = 'cm-b'; b.textContent = it.label; b.title = it.title || it.label;
    b.setAttribute('aria-pressed', 'false'); b.onclick = () => open(it.id);
    list.append(b); btn[it.id] = b;
  }
  master.append(mbar, list); document.body.append(master);
  // (small: only the bar shows, everything else in the menu (its buttons, a lab's own rows) hidden by the css; its right
  // edge stays where it was; open windows stay open)
  function shrink(on, keep = true) {
    const r = master.getBoundingClientRect();
    small = !!on; master.classList.toggle('cm-small', small);
    master.style.maxWidth = small ? Math.ceil(r.width) + 'px' : '';          // (never wider than it is open)
    const say = small ? 'Open this menu' : 'Shrink this menu to its bar';
    // (its hover description: where the lab's hover tips have taken the title into data-tip, there)
    mini.textContent = small ? '+' : '−'; if (mini.dataset.tip != null) mini.dataset.tip = say; else mini.title = say;
    mini.setAttribute('aria-label', say); mini.setAttribute('aria-expanded', String(!small));
    if (keep) { master.style.left = '0px'; place(master, r.right - master.offsetWidth, r.top); tidy(); }          // (measured at the left, where nothing squeezes it)
  }
  shrink(false, false);
  mini.onclick = () => shrink(!small);
  function make(it) {
    const w = document.createElement('section'); w.className = 'cw'; w.id = 'win-' + it.id; w.hidden = true;
    w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', it.label);
    const bar = document.createElement('div'); bar.className = 'cw-bar';
    const t = document.createElement('span'); t.className = 'cw-title'; t.textContent = it.label;
    const x = document.createElement('button'); x.className = 'cw-x'; x.textContent = '×'; x.title = 'Close'; x.setAttribute('aria-label', 'Close ' + it.label);
    x.onclick = () => open(it.id, false);
    bar.append(t, x);
    const body = document.createElement('div'); body.className = 'cw-body';
    w.append(bar, body); document.body.append(w);
    w.addEventListener('pointerdown', () => front(it.id), true);
    const W = { el: w, body, it, moved: false };
    drag(bar, w, () => { W.moved = true; size(W, at(w)[1]); save(); }, (e) => e.target === x);
    wins.set(it.id, W);
    return W;
  }
  function drag(bar, el, done, skip) {
    let g = null;
    bar.addEventListener('pointerdown', (e) => {
      if (skip && skip(e)) return;
      if (e.button != null && e.button > 0) return;
      const r = el.getBoundingClientRect(); g = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top };
      bar.setPointerCapture(e.pointerId); e.preventDefault();
    });
    bar.addEventListener('pointermove', (e) => { if (!g || e.pointerId !== g.id) return; place(el, e.clientX - g.dx, e.clientY - g.dy); });
    const end = (e) => { if (!g || e.pointerId !== g.id) return; g = null; done(); };
    bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
  }
  function place(el, x, y) {
    const w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = Math.round(clamp(x, 0, Math.max(0, innerWidth - w))) + 'px';
    el.style.top = Math.round(clamp(y, 0, Math.max(0, Math.min(innerHeight - h, innerHeight - 40)))) + 'px';
  }
  const at = (el) => [parseFloat(el.style.left) || 0, parseFloat(el.style.top) || 0];
  function save() {
    const s = { master: moved ? at(master) : null, small, open: order.slice(), at: { ...(kept.at || {}) } };
    for (const [id, W] of wins) if (!W.el.hidden && W.moved) s.at[id] = at(W.el);
    try { sessionStorage.setItem(store, JSON.stringify(s)); } catch (_) { /* not kept */ }
    kept = s;
  }
  // (a window as wide as W0 where it fits, no taller than the screen under where its top is, or than `room`; its inside scrolls)
  // (one too tall for the screen at that width goes twice as wide, its controls in two columns: they wrap rather than scroll)
  function size(W, y, room = innerHeight - y - GAP) {
    const s = strip() ? rect(strip()) : { y: 0, h: 0 }, wide = Math.min(2 * W0, innerWidth - master.offsetWidth - 3 * GAP); W.el.classList.remove('wide'); W.el.style.maxHeight = 'none'; W.el.style.width = Math.min(innerWidth < 480 ? 480 : W0, innerWidth - 2 * GAP) + 'px';
    if (W.el.offsetHeight > innerHeight - FOOT - s.y - s.h - GAP && wide > 1.5 * W0) { W.el.classList.add('wide'); W.el.style.width = wide + 'px'; }
    W.el.style.maxHeight = Math.max(160, room) + 'px';
  }
  let moved = false;                                       // (has the menu been dragged?)
  const oneOnly = () => innerWidth < 720 || innerHeight < 480, rect = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  // the menu's own place: at the right of the strip where there is room for both, else under it
  function dock() {
    if (moved) { place(master, ...at(master)); return; }
    master.style.left = '0px'; const s = strip() ? rect(strip()) : { x: 0, y: 0, w: 0, h: 0 }, w = master.offsetWidth; place(master, innerWidth - w - GAP, s.x + s.w + 2 * GAP + w <= innerWidth ? GAP : s.y + s.h + GAP);
  }
  // a window put in a free place; windows opened before it closed, oldest first, until there is one
  function settle(id, among = order) {
    const W = wins.get(id); size(W, 0, 9999); const h = W.el.offsetHeight, w = W.el.offsetWidth;
    for (;;) {
      const old = among.filter((q) => q !== id && order.includes(q)), base = [strip(), master].filter(Boolean).map(rect);
      const spot = (!oneOnly() || !old.length) && freeSpot(w, h, [...base, ...old.map((q) => rect(wins.get(q).el))], innerWidth, innerHeight - FOOT);
      if (spot) { size(W, spot.y, spot.h); place(W.el, spot.x, spot.y); return; }
      if (!old.length) { const y = Math.min(Math.max(...base.map((b) => b.y + b.h)) + GAP, Math.max(0, innerHeight - 160 - GAP)); size(W, y); place(W.el, GAP, y); return; }
      open(old[0], false);
    }
  }
  // everything put right again: the screen has another size, or the menu or the strip has
  function tidy() {
    dock(); if (oneOnly()) while (order.length > 1) open(order[0], false);
    const done = []; for (const id of order.slice()) { const W = wins.get(id); if (W.el.hidden) continue; if (W.moved && !oneOnly()) { place(W.el, ...at(W.el)); size(W, at(W.el)[1]); } else { W.moved = false; settle(id, done); } done.push(id); }
    save();
  }
  function front(id) {
    const W = wins.get(id); if (!W || W.el.hidden) return;
    const i = order.indexOf(id); if (i >= 0) order.splice(i, 1); order.push(id);
    W.el.style.zIndex = ++z;
  }
  function open(id, on) {
    const W = wins.get(id) || make(items.find((i) => i.id === id));
    const want = on == null ? W.el.hidden : !!on;
    if (want === !W.el.hidden) { if (want) front(id); return; }
    W.el.hidden = !want; btn[id].classList.toggle('on', want); btn[id].setAttribute('aria-pressed', String(want));
    if (want) {
      onOpen(id, true);
      const k = kept.at && kept.at[id]; if (!W.moved && k && !oneOnly()) { size(W, k[1]); place(W.el, k[0], k[1]); W.moved = true; }
      if (oneOnly()) W.moved = false; if (W.moved && !oneOnly()) { place(W.el, ...at(W.el)); size(W, at(W.el)[1]); } else settle(id);
      front(id);
    } else {
      const i = order.indexOf(id); if (i >= 0) order.splice(i, 1);
      onOpen(id, false);
    }
    save();
  }
  requestAnimationFrame(() => {
    if (kept.small) shrink(true, false);
    if (kept.master) { moved = true; place(master, kept.master[0], kept.master[1]); }
    dock(); for (const id of kept.open || []) if (items.some((i) => i.id === id)) open(id, true);
  });
  drag(mbar, master, () => { moved = true; save(); }, (e) => mini.contains(e.target));
  addEventListener('resize', tidy); if (strip()) new ResizeObserver(() => tidy()).observe(strip());
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !order.length) return;
    const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    open(order[order.length - 1], false);
  });
  return { master, open, minimise: shrink, isSmall: () => small, front, tidy, isOpen: (id) => !!(wins.get(id) && !wins.get(id).el.hidden), body: (id) => (wins.get(id) || make(items.find((i) => i.id === id))).body };
}
