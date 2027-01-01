// WHAT THERE IS TO MAKE AND BUILD WITH: what you carry, and the crates at the base after it. Plain sums (tests/stations.test.mjs); crates.js is the crates themselves.
//   const S = makeStores({ yours, crates })      yours: your store (labs/holo-ui/logic.js); crates(at): [{ box, ... }, ...], those that count at a place, the nearest first
//   S.have(id, at)         how many there are, yours and the crates'
//   S.take({ id: n }, at)  taken out, yours first: [{ id, n, from: null | crate }, ...] (whose light goes over from where), or null and nothing is touched if there is not enough
//   S.put(id, n, at)       put away, yours first: how many had no room anywhere
//   S.times(of, at)        how many times over `of` could be paid             S.lacks(of, at) -> { id: n } what is missing of it
// A big stone is worth three small ones in whatever asks for big ones (rules_things.js WORTH): have() counts only the thing itself, times/lacks/take know the worth.
import { count, add, take as takeSlot } from '../../labs/holo-ui/logic.js?v=9';
import { WORTH } from './rules_things.js?v=10';

// n of a thing out of one store, whichever slots it lies in: how many came
export function takeOut(s, id, n) { let left = n; for (let i = 0; i < s.slots.length && left > 0; i++) { const q = s.slots[i]; if (q && q.id === id) left -= takeSlot(s, i, left)?.n || 0; } return n - left; }
export const swaps = (id) => Object.entries(WORTH[id] || {});          // (what else it can be paid in: [[other, how many for one]])

export function makeStores({ yours, crates = () => [] }) {
  const all = (at) => [{ box: yours, crate: null }, ...crates(at).map((c) => ({ box: c.box, crate: c }))], have = (id, at) => all(at).reduce((s, q) => s + count(q.box, id), 0);
  // (how `n` of a thing would be paid: { id: how many of each }, or null)
  function pay(id, n, left) { const out = {}, own = Math.min(n, left(id)); let need = n - own; if (own) out[id] = own; for (const [other, k] of swaps(id)) { const m = Math.min(need, Math.floor(left(other) / k)); if (m > 0) { out[other] = m * k; need -= m; } } return need ? null : out; }
  // (the whole bill: each thing's own first, so that small stones asked for as themselves are not spent as big ones)
  function bill(of, at) {
    const used = {}, left = (id) => have(id, at) - (used[id] || 0), out = {}, ids = Object.keys(of).sort((a, b) => swaps(a).length - swaps(b).length);
    for (const id of ids) { if (!(of[id] > 0)) continue; const p = pay(id, of[id], left); if (!p) return null; for (const [k, n] of Object.entries(p)) { used[k] = (used[k] || 0) + n; out[k] = (out[k] || 0) + n; } } return out;
  }
  const S = {
    have, bill,
    take(of, at) { const B = bill(of, at); if (!B) return null; const out = []; for (const [id, n] of Object.entries(B)) { let need = n; for (const q of all(at)) { if (need <= 0) break; const got = takeOut(q.box, id, need); if (got) { need -= got; out.push({ id, n: got, from: q.crate }); } } } return out; },
    put(id, n, at) { let left = n; for (const q of all(at)) { if (left <= 0) break; left -= add(q.box, id, left); } return left; },
    times(of, at) { if (!Object.keys(of).length) return 0; let lo = 0, hi = 1; const ok = (k) => !!bill(Object.fromEntries(Object.entries(of).map(([id, n]) => [id, n * k])), at); while (hi < 512 && ok(hi)) { lo = hi; hi *= 2; } while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ok(m)) lo = m; else hi = m; } return lo; },
    lacks(of, at) { const used = {}, out = {}; for (const id of Object.keys(of).sort((a, b) => swaps(a).length - swaps(b).length)) { const left = (k) => have(k, at) - (used[k] || 0); let need = of[id] - Math.min(of[id], left(id)); used[id] = (used[id] || 0) + (of[id] - need); for (const [other, k] of swaps(id)) { const m = Math.min(need, Math.floor(left(other) / k)); used[other] = (used[other] || 0) + m * k; need -= m; } if (need > 0) out[id] = need; } return out; },
  };
  return S;
}
// THE CRATES BESIDE WHAT IS MADE BY HAND (labs/holo-ui/recipes.js store.near). The game's maker: "when you make tools can it automatically access the resources in the nearby crates?"
//   makeNear({ crates, at, changed, sent })      crates(at) as above, at(): where you are, changed(crate), sent(crate, id): one went over to your hands. The list is looked up again every LOOK ms
const LOOK = 200;
export function makeNear({ crates, at, changed = () => {}, sent = () => {}, now = () => performance.now() }) {
  let L = [], t = -Infinity; const list = () => { if (now() - t > LOOK) { t = now(); L = crates(at()); } return L; };
  return { have: (id) => list().reduce((s, c) => s + count(c.box, id), 0), take(id) { for (const c of list()) if (takeOut(c.box, id, 1)) { changed(c); sent(c, id); return () => { const k = add(c.box, id, 1); changed(c); return k > 0; }; } return null; } };
}
// what of a building's bill goes over in this load: { id: n } in the things themselves (big stones paid in small ones come as `rock`'s share of small ones), out of what is still wanted
export function load(of, put, S, at) { const out = {}; for (const id of Object.keys(of).sort((a, b) => swaps(a).length - swaps(b).length)) { let n = of[id] - (put[id] || 0); while (n > 0 && !S.bill({ ...out, [id]: n }, at)) n--; if (n > 0) out[id] = n; } return out; }
export const wants = (of, put = {}) => Object.fromEntries(Object.entries(of).map(([id, n]) => [id, n - (put[id] || 0)]).filter(([, n]) => n > 0));
// what everything you have planned and not yet put up still wants, the rest of your fences with it: { id: n } (so much of it your partner leaves with you)
// WHAT YOU TOOK OUT OF A CRATE YOURSELF is wanted for something, planned or not: thirteen logs for a canoe, and your partner said "I'll put it away" and took seven of them straight back, twice.
//   const O = makeOut(ids); O.step(up, have)      each frame: is a crate's page up (no animal's pack), and have(id): how many you carry      O.out[id]: so many of what you carry came out of one
export function makeOut(ids) { let was = null; const out = {}; return { out, step(up, have) { if (up) was ||= Object.fromEntries(ids.map((id) => [id, have(id)])); else if (was) { for (const id of ids) out[id] = Math.max(0, (out[id] || 0) + have(id) - was[id]); was = null; } for (const id of ids) if (out[id] > have(id)) out[id] = have(id); } }; }
export function meantFor(planned, fence = null) { const M = { ...(fence || {}) }; for (const b of planned) if (!b.built && b.K?.of) for (const [id, n] of Object.entries(wants(b.K.of, b.put))) M[id] = (M[id] || 0) + n; return M; }
