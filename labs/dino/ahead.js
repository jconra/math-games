// THE LONG SUMS OF THE LOADING, DONE OFF THE PAGE'S OWN THREAD (aheadworker.js says which). The page asks for a thing by its name and gets a promise of
// it, or of null when no worker can make it (none to be had, one that will not start, a sum that fails): then the page makes it itself, as it always did, and
// nothing is said. So everything asked for here has its maker on the page too, and both give the same.
//   const A = makeAhead({ lanes, land: { name, clearing, ore } })
//   A.ask('bark', { ... }) -> promise      in the order asked, each in the first worker that is free; those that need the land only in the first LAND lanes,
//                                          so it is read no more often than that
//   A.done()                               the workers let go (whatever is still asked for comes to null)
// lanes: how many workers (lanesFor: by the machine's processors, two left for the page and the graphics card, and by the quality). 0: none
export const LAND = 2, NEEDS_LAND = new Set(['jungle', 'top', 'bed']);
export const lanesFor = (cores = 4, tier = 'normal') => Math.max(1, Math.min(tier === 'potato' ? 2 : 4, (cores || 4) - 2));
export function makeAhead({ lanes = lanesFor(globalThis.navigator?.hardwareConcurrency), land = null, start = () => new Worker(new URL('./aheadworker.js?v=2', import.meta.url), { type: 'module' }) } = {}) {
  const L = [], line = [], asked = new Map(), missed = []; let n = 0, over = false;
  const may = (l, job) => !NEEDS_LAND.has(job) || l.i < LAND;
  function next(l) {
    if (l.busy || l.dead || over) return; const k = line.findIndex((q) => may(l, q.job)); if (k < 0) return; const q = line.splice(k, 1)[0]; l.busy = q; q.of.from = Math.round(performance.now()); q.of.lane = l.i;
    try { l.w.postMessage({ id: q.id, job: q.job, what: NEEDS_LAND.has(q.job) ? { ...q.what, land } : q.what }); } catch (e) { l.busy = null; give(q.id, null); next(l); }
  }
  const log = [], give = (id, out) => { const q = log.find((l) => l.id === id); if (q) { q.end = Math.round(performance.now()); if (out === null) q.none = true; } if (out === null && !over) missed.push(id); const go = asked.get(id); asked.delete(id); go?.(out); };
  // (one that fell over: its job comes to nothing, and what only it could have done with it)
  function lost(l) { l.dead = true; const q = l.busy; l.busy = null; try { l.w?.terminate(); } catch (e) { /* gone */ } if (q) give(q.id, null); if (!L.some((o) => !o.dead && o.i < LAND)) for (const o of line.filter((o) => NEEDS_LAND.has(o.job))) { line.splice(line.indexOf(o), 1); give(o.id, null); } if (L.every((o) => o.dead)) for (const o of line.splice(0)) give(o.id, null); }
  for (let i = 0; i < lanes; i++) { const l = { i, w: null, busy: null, dead: false }; L.push(l); try { l.w = start(i); l.w.onmessage = ({ data }) => { l.busy = null; give(data.id, data.trouble ? null : data.out); next(l); }; l.w.onerror = (e) => { e?.preventDefault?.(); lost(l); }; } catch (e) { l.dead = true; } }
  return {
    get lanes() { return L.filter((l) => !l.dead).length; },
    missed, log,          // (what came to nothing and was made by the page; when each was asked for, begun and there: for the rigs)
    ask(job, what = {}) { if (over || L.every((l) => l.dead) || (NEEDS_LAND.has(job) && !L.some((l) => !l.dead && l.i < LAND))) return Promise.resolve(null); return new Promise((go) => { const id = ++n; asked.set(id, go); const of = { id, job, asked: Math.round(performance.now()) }; log.push(of); line.push({ id, job, what, of }); for (const l of L) next(l); }); },
    done() { over = true; line.length = 0; for (const l of L) { l.dead = true; try { l.w?.terminate(); } catch (e) { /* gone */ } } for (const id of [...asked.keys()]) give(id, null); },
  };
}
