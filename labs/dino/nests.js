// THE NESTS OF THE ISLAND, as a page asks for them (Mathozoic Island): isle.nests, and isle.near(x, z, r).nests. Two sorts, drawn and told of alike:
//   laid      those the wild lay as the island lives (labs/ecosystem-rt), near people: their eggs hatch there by themselves
//   kept      one of each kind, by the island itself, so that whoever looks finds one: the wild lay in some weeks only, and few. A STAND-IN. Each at its own place (settle, below), for good, from the
//             moment a page asks for them (keep). Its eggs do not hatch; one that was taken is laid again after `AGAIN` days. A grown one of the kind keeps about it while people are near (labs/ecosystem-rt/eggs.js)
//   keep(on)      the kept nests are there from now on (not on the first day: the page says)        all        every kept one: { id, kind, x, z, eggs, was }
//   near(x, z, r)     [{ id, kind, name, x, y, z, r, eggs, may (one may be taken: STAY always lie on), kept, mum (the animal that keeps about it, or 0), days (till they hatch by themselves) }]
//   next(id, from)   the egg that is taken next: { i (its number), x, y, z, turn, lie }, or null: the one nearest to from { x, z }, whoever takes it (else the last one)
//   take(id, i)   that egg out of it, and its place stays empty till one is laid again: { kind, form, x, y, z, turn } where it lay, or null       how(k)     'friendly': she only looks; 'stern': she comes at you (what she does: eggs.js MUM)
//   bare([{ x, z, r }])      ground that is trodden bare where people go about eggs and babies: nothing low grows there (all of them each time)
//   form(kind)    which of its kind's animals the kept nest is of
//   A HUNTER'S NEST has two parents, who take turns at it (labs/ecosystem-rt/parents.js; every number parentrules.js), from the day it is kept on, wherever anybody is:
//   two(id)       [{ id, at: 'home' | 'off' | 'back', why, sure (how sure it is of you, 0 to 1), asleep }, ...] or null       thief(id)    somebody has an egg of that nest in his arms; thief(null): no more
//   kinds         eggkinds.js EGGS       egg(kind)      the look of one egg (three.js: { geometry, material }), for a page that carries it       hatch(q), feed(id, n)     labs/ecosystem-rt/eggs.js
// Plain JavaScript but for `work` (nestwork.js), which draws: tests/nests.test.mjs runs without it.
import { EGGS, KINDS, STAY, layOf } from './eggkinds.js?v=2';

export const SEAT = { slope: 0.2, dry: 1.4, trunk: 1.2, apart: 30, tries: 90, step: 4, deep: 0.8, steep: 0.75 }, AGAIN = 3, WATCH = [150, 220], RISE = 40;
const rand = (n, s) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

// WHERE A KEPT NEST LIES: level, dry, open ground, off trunks, stones and what is built, that someone can walk to straight from the lab without wading deep or climbing. land: { heightAt, depthAt, sea, half, lab: { x, z }, around(x, z, r) }
export function good(land, x, z, r, others = []) {
  const h = land.heightAt(x, z); if (Math.abs(x) > land.half - 30 || Math.abs(z) > land.half - 30 || h < land.sea + SEAT.dry || land.depthAt(x, z) > 0) return false; if (others.some((q) => Math.hypot(q.x - x, q.z - z) < SEAT.apart)) return false;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, R = r + 0.6, y = land.heightAt(x + Math.cos(a) * R, z + Math.sin(a) * R); if (Math.abs(y - h) > SEAT.slope * R || land.depthAt(x + Math.cos(a) * 3, z + Math.sin(a) * 3) > 0) return false; }
  const N = land.around(x, z, r + 3), off = (L, m) => (L || []).some((s) => { const u = s.half ? Math.max(-s.half, Math.min(s.half, (x - s.x) * Math.sin(s.heading) + (z - s.z) * Math.cos(s.heading))) : 0; return Math.hypot(x - s.x - (s.half ? Math.sin(s.heading) * u : 0), z - s.z - (s.half ? Math.cos(s.heading) * u : 0)) < (s.r || 0.4) + r + m; }); return !(off(N.trunks, SEAT.trunk) || off(N.boulders, 0.5) || off(N.fallen, 0.5) || off(N.stumps, 0.4) || off(N.bushes, 0.7) || off(N.fences, 4) || off(N.built, 6) || (N.sites || []).some((s) => Math.hypot(s.x - x, s.z - z) < (s.long || 4) / 2 + r + 2)); // (sites: where ore is dug)
}
export function reached(land, x, z) { const { x: X, z: Z } = land.lab, l = Math.hypot(x - X, z - Z), n = Math.ceil(l / SEAT.step); let h0 = null; for (let i = 0; i <= n; i++) { const k = i / n, px = X + (x - X) * k, pz = Z + (z - Z) * k; if (l * k < 14) continue; if (land.depthAt(px, pz) > SEAT.deep) return false; const h = land.heightAt(px, pz); if (h0 !== null && Math.abs(h - h0) > SEAT.steep * SEAT.step) return false; h0 = h; } return true; }
export function settle(land, kind, others = []) {
  const E = EGGS[kind], n = KINDS.indexOf(kind), [a, b] = E.far; for (const way of [reached, () => true]) for (let i = 0; i < SEAT.tries; i++) { const w = (rand(n + 1, 3) + i * 0.381966) * Math.PI * 2, r = a + (b - a) * rand(n * 97 + i, 5) + (i > SEAT.tries / 2 ? (i - SEAT.tries / 2) * 3 : 0), x = land.lab.x + Math.sin(w) * r, z = land.lab.z + Math.cos(w) * r; if (good(land, x, z, E.bowl + E.rim, others) && way(land, x, z)) return { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }; } return null;
}

export function makeNests({ L, SPECIES, land, saved = null, heightAt, post, wake = () => {}, mums = () => [], nameOf = (kind) => kind, dayNow = () => 0, changed = () => {}, work = null }) {
  const half = L.world / 2, K = new Map(), had = saved && Array.isArray(saved.list) ? saved.list : []; let on = false, how = 'friendly', laid = [], people = [], since = 9, sent = '', settling = null, running = false, worn = [], trod = '[]', guard = '', open = 0, two = []; const kindK = new Map(SPECIES.map((s, k) => [s.id, k]));
  const put = (q) => { K.set(q.id, q); changed(); }; for (const q of had) if (EGGS[q.kind]) { K.set('nest-' + q.kind, { id: 'nest-' + q.kind, kind: q.kind, form: q.form | 0, x: q.x, z: q.z, out: Array.isArray(q.out) ? q.out.map((d) => dayNow() - d) : [], at: Array.isArray(q.out) ? q.out.map((_, i) => q.at?.[i] ?? EGGS[q.kind].eggs - 1 - i) : [], up: 1 }); on = true; }
  const eggsOf = (q) => EGGS[q.kind].eggs - q.out.length, all = () => [...K.values()], send = (eggs) => { if (running) post({ type: 'folk', eggs }); };
  // (a nest laid in the run: known by where it lies)
  const wild = () => laid.filter((q) => { const E = EGGS[SPECIES[q.k].id]; return E && !E.kept; }).map((q) => ({ id: 'laid' + Math.round(q.x * 10) + ',' + Math.round(q.z * 10), kind: SPECIES[q.k].id, form: q.form, x: q.x, z: q.z, laid: true, n: q.n, days: q.days }));
  // (the eggs that lie in it, by their numbers: eggkinds.js layOf. Those out of a nest laid in the run are known while the page is open)
  const holes = new Map(), lies = (q) => { const gone = q.laid ? holes.get(q.id) || [] : q.at, L = []; for (let i = 0, n = q.laid ? q.n + gone.length : EGGS[q.kind].eggs; i < n; i++) if (!gone.includes(i)) L.push(i); return L; };
  const card = (q) => { const m = mums().find((a) => a.mum === q.id), n = q.laid ? q.n : eggsOf(q); return { id: q.id, kind: q.kind, form: q.form, name: nameOf(q.kind, q.form), x: q.x, y: heightAt(q.x, q.z), z: q.z, r: EGGS[q.kind].bowl, eggs: n, may: n > STAY, kept: !q.laid, mum: m ? m.id : 0, days: q.laid ? q.days : null }; };
  // (their places, one kind after another, a kind a frame: each asks a good deal of the land)
  function* settles() { for (const kind of KINDS) { if (K.has('nest-' + kind)) continue; const p = settle(land, kind, all()); yield; if (p) put({ id: 'nest-' + kind, kind, form: formFor(kind), ...p, out: [], at: [], up: people.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 90) ? 0 : 1 }); yield; } }
  const formFor = (kind) => { const F = SPECIES[kindK.get(kind)].forms, as = F && EGGS[kind].as ? F.findIndex((f) => f[0] === EGGS[kind].as) : -1; return as >= 0 ? as : F ? Math.floor(rand(KINDS.indexOf(kind) + 1, 11) * F.length) : 0; };
  const api = {
    kinds: EGGS, get all() { return all().map((q) => ({ id: q.id, kind: q.kind, x: q.x, z: q.z, eggs: eggsOf(q), was: EGGS[q.kind].eggs })); }, keep(v = true) { if (v && !on) on = true; if (v) wake(); }, get kept() { return on; }, form: formFor, bare(list = []) { const s = JSON.stringify(list); if (s !== trod) { trod = s; worn = list; changed(); } }, how(k) { if (k) how = k; return how; }, name: nameOf,
    near(x, z, r) { const out = []; for (const q of [...K.values(), ...wild()]) if (Math.hypot(q.x - x, q.z - z) < r + EGGS[q.kind].bowl) out.push(card(q)); return out; },
    of: (id) => { const q = K.get(id) || wild().find((w) => w.id === id); return q ? card(q) : null; },
    next(id, from = null) {
      const q = K.get(id) || wild().find((w) => w.id === id), c = q && card(q); if (!c || !c.may) return null; const L = lies(q), far = (i) => { const o = layOf(q.kind, i); return Math.hypot(q.x + o.x - from.x, q.z + o.z - from.z); }, i = from ? L.reduce((a, b) => (far(b) < far(a) ? b : a)) : L[L.length - 1], o = layOf(q.kind, i);
      return { i, ...(work ? work.at(q, i) : { x: q.x + o.x, y: c.y + 0.1, z: q.z + o.z, turn: o.turn, lie: o.lie }) };
    },
    take(id, i = -1) { const q = K.get(id) || wild().find((w) => w.id === id); if (!q) return null; const c = card(q); if (!c.may) return null; const L = lies(q); if (!L.includes(i)) i = L[L.length - 1]; const o = layOf(q.kind, i), lay = work ? work.at(q, i) : { x: q.x + o.x, y: c.y + 0.1, z: q.z + o.z, turn: o.turn }; if (q.laid) { holes.set(q.id, [...(holes.get(q.id) || []), i]); send({ take: { x: q.x + half, y: q.z + half } }); const w = laid.find((n) => n.x === q.x && n.z === q.z); if (w) w.n--; } else { q.out.push(dayNow()); q.at.push(i); }          /* (days; saved as how long ago: every opening of the game counts from 0) */ return { kind: q.kind, form: q.form, ...lay }; },
    two: (id) => { const g = two.find((q) => q.id === id); return g ? g.two.filter(Boolean) : null; }, thief(id) { const of = id && K.get(id); send({ thief: { id: of && EGGS[of.kind].meat ? id : '', on: true } }); },
    egg: (kind) => (work ? work.egg(kind) : null), hatch(q) { wake(); send({ hatch: { ...q, x: q.x + half, y: q.z + half, h: Math.atan2(Math.cos(q.heading || 0), Math.sin(q.heading || 0)) } }); }, feed: (id, n) => send({ feed: { id, n } }),
  };
  return {
    api, near: api.near, get any() { return K.size > 0 || worn.length > 0; }, places: () => [...all().map((q) => ({ x: q.x, z: q.z, r: EGGS[q.kind].bowl + 0.25 })), ...worn],
    told(folk) { if (folk && folk.nests) laid = folk.nests; if (folk && folk.guard) two = folk.guard; }, starts() { running = false; laid = []; two = []; holes.clear(); sent = guard = ''; }, began() { running = true; since = 9; open = 4; if (on) wake(); },
    // each frame: the kept nests found their places; what was taken laid again; who is near which told to the simulation
    update(dt, camera, persons = []) {
      people = persons.filter(Boolean); if (on && !settling && KINDS.some((k) => !K.has('nest-' + k)) && land.ready()) settling = settles(); if (settling && settling.next().done) settling = null;
      const day = dayNow(); for (const q of K.values()) { if (q.out.length && day - q.out[0] > AGAIN) { q.out.shift(); q.at.shift(); } if (q.up < 1) q.up = Math.min(1, q.up + dt / 6); }
      // (the hunters' nests, told of once each: with the page just opened their parents are there from the first moment, else they come where nobody sees it)
      if (running && on) { open = Math.max(0, open - dt); const g = all().filter((q) => EGGS[q.kind].meat), s = g.map((q) => q.id).join(); if (s !== guard) { guard = s; send({ guard: g.map((q) => ({ id: q.id, kind: q.kind, form: q.form, x: q.x + half, y: q.z + half })), fresh: open > 0 }); } }
      if (running && on && (since += dt) > 1) { since = 0; const w = all().filter((q) => { const d = Math.min(Infinity, ...people.map((p) => Math.hypot(p.x - q.x, p.z - q.z))); q.by = d < (q.by ? WATCH[1] : WATCH[0]); return q.by && !EGGS[q.kind].meat; }).map((q) => ({ id: q.id, kind: q.kind, x: q.x + half, y: q.z + half, how })), s = w.map((q) => q.id + q.how).join(); if (s !== sent) { sent = s; send({ watch: w }); } }
      if (work) work.update(dt, camera, [...K.values(), ...wild().map((q) => ({ ...q, up: 1 }))].map((q) => ({ id: q.id, kind: q.kind, x: q.x, z: q.z, lie: lies(q), up: q.up })));
    },
    saved: () => (K.size ? { nests: { v: 1, list: all().map(({ kind, form, x, z, out, at }) => ({ kind, form, x, z, ...(out.length ? { out: out.map((d) => Math.round((dayNow() - d) * 100) / 100), at } : {}) })) } } : {}), dispose() { if (work) work.dispose(); },
  };
}
