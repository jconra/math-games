// THE EROSION LAB'S RATINGS: one to five stars on any land, each kept with that land's full settings (and a small
// picture) in the browser, so the lands liked best can be brought back, sent, and leaned toward by Random land.
// No drawing and no page here: the lab's page (main.js) calls these, and so do the tests.
//   loadRatings(store), saveRatings(store, list)   the list kept under KEY in the browser's own storage
//   landKey(settings)                               what makes two lands the same land: every setting but how it is viewed
//   rate(list, { stars, name, settings, thumb })    a land rated (rated again: its stars replaced); the list is capped
//   sorted(list)                                    best first, newest first among equals
//   ratingsText(list)                               all of it as text, for the clipboard (no pictures)
//   learned(list)                                   { liked, disliked, ready }: what Random land may lean on
//   vary(settings, ranges, rand, amount)            a liked land with every slider nudged a little and new seeds
//   distance(a, b, ranges)                          how unlike two lands' settings are, 0 (the same) to 1
//   keepFresh(fresh, L, ranges)                     false: this fresh random land is nearer a disliked land than any liked
export const KEY = 'erosionlab.ratings', MOST = 300, HANDFUL = 5;

export function loadRatings(store) {
  try { const v = JSON.parse(store.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter((r) => r && r.settings && r.stars >= 1 && r.stars <= 5) : []; } catch (e) { return []; }
}
// (false when the browser would not keep it: storage full or switched off)
export function saveRatings(store, list) { try { store.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }

// (the view's own settings, the sun, the camera's mode, are not the land: the same land lit differently is one land)
export function landKey(settings) { const s = JSON.parse(JSON.stringify(settings)); delete s.view; return JSON.stringify(s); }

export function rate(list, { stars, name, settings, thumb, when }) {
  const key = landKey(settings), at = list.findIndex((r) => landKey(r.settings) === key);
  const row = { stars: Math.max(1, Math.min(5, Math.round(stars))), name: name || 'Random land', when: when || new Date().toISOString(), settings: JSON.parse(JSON.stringify(settings)), thumb: thumb || (at >= 0 ? list[at].thumb : '') };
  if (at >= 0) list[at] = row; else list.push(row);
  // (over the cap: the oldest of the lowest-rated go first)
  while (list.length > MOST) { let worst = 0; for (let i = 1; i < list.length; i++) if (list[i].stars < list[worst].stars || (list[i].stars === list[worst].stars && list[i].when < list[worst].when)) worst = i; list.splice(worst, 1); }
  return row;
}
export function starsOf(list, settings) { const key = landKey(settings), r = list.find((q) => landKey(q.settings) === key); return r ? r.stars : 0; }
export function sorted(list) { return list.slice().sort((a, b) => b.stars - a.stars || (a.when < b.when ? 1 : a.when > b.when ? -1 : 0)); }

export function ratingsText(list) {
  const L = sorted(list);
  return ['Erosion Lab ratings: ' + L.length + ' lands, best first. Each land: its stars, name and date, then its settings on one line (paste that line into Starts, "Use", to see the land).',
    ...L.map((r) => '\n' + '*'.repeat(r.stars) + ' (' + r.stars + ' of 5)  ' + r.name + '  ' + String(r.when).slice(0, 16).replace('T', ' ') + '\n' + JSON.stringify(r.settings))].join('\n');
}

export function learned(list) {
  const liked = list.filter((r) => r.stars >= 4), disliked = list.filter((r) => r.stars <= 2);
  return { liked, disliked, ready: list.length >= HANDFUL && liked.length > 0 };
}
// (a five-star land twice as likely as a four-star one)
export function pickLiked(liked, rand = Math.random) {
  const w = liked.map((r) => (r.stars >= 5 ? 2 : 1)), tot = w.reduce((a, b) => a + b, 0); let t = rand() * tot;
  for (let i = 0; i < liked.length; i++) { t -= w[i]; if (t < 0) return liked[i]; }
  return liked[liked.length - 1];
}
const getAt = (o, path) => path.split('.').reduce((v, k) => (v == null ? v : v[k]), o);
const setAt = (o, path, v) => { const ks = path.split('.'); let t = o; for (let i = 0; i < ks.length - 1; i++) t = t[ks[i]] ?? (t[ks[i]] = {}); t[ks[ks.length - 1]] = v; };
// ranges: [{ k: 'rivers.time', kind: 'slider', a, b, step } | { k, kind: 'seed' } | { k, kind: 'toggle' | 'choice' | 'colour' }]
export function vary(settings, ranges, rand = Math.random, amount = 0.12) {
  const s = JSON.parse(JSON.stringify(settings));
  for (const r of ranges) {
    if (r.kind === 'seed') setAt(s, r.k, 1 + Math.floor(rand() * 99999));
    else if (r.kind === 'slider') {
      const v = getAt(s, r.k); if (typeof v !== 'number') continue;
      const st = r.step || (r.b - r.a) / 100, n = Math.max(r.a, Math.min(r.b, v + (rand() * 2 - 1) * amount * (r.b - r.a)));
      setAt(s, r.k, +(r.a + Math.round((n - r.a) / st) * st).toFixed(6));
    }
  }
  return s;
}
export function distance(a, b, ranges) {
  let sum = 0, n = 0;
  for (const r of ranges) {
    if (r.kind === 'seed' || r.kind === 'colour') continue;
    const x = getAt(a, r.k), y = getAt(b, r.k); if (x === undefined || y === undefined) continue;
    sum += r.kind === 'slider' ? Math.min(1, Math.abs(x - y) / Math.max(1e-9, r.b - r.a)) : (x === y ? 0 : 1); n++;
  }
  return n ? sum / n : 0;
}
export function keepFresh(fresh, L, ranges) {
  if (!L.disliked.length) return true;
  const near = (rows) => Math.min(...rows.map((r) => distance(fresh, r.settings, ranges)));
  return near(L.disliked) >= near(L.liked);
}
