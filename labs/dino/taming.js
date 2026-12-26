// FEEDING A PLANT EATER UNTIL IT TRUSTS YOU, as a page asks for it (Mathozoic Island, slice 5): isle.tame. The rules, and every number of them, are the simulation's
// (labs/ecosystem-rt/tame.js, tamerules.js TAME); this tells it where people stand and what they hold out, says back what each animal does about it, and draws that: its mouth to the
// food, its chewing, the berries, the trough. Places are the land's own metres. README.md, "Taming".
//
//   offers(x, z, r)       who near there could be offered food, the nearest first: [{ id, kind, name, x, z, off, may, why, wants, day, trust, tame }]; why not: 'full', 'afraid', 'asleep',
//                         'busy', 'meat', 'other' (it eats insects), 'swims', 'flies', 'water', 'far' (out of its notice); wants: how many berries it would eat now; day: how many are its food for a day
//   hold({ id, berries, at })   food held out to that one: at() -> { x, y, z, wx, wz }: the palm, and the way it points, asked each frame; berries: how many lie in the hand. Again with more: the next handful
//   letGo()               the hand comes back
//   putDown({ x, z, berries, id }) -> 'h1'       berries on the ground, for that one or whoever comes;   takeUp('h1') -> how many were left
//   trough({ x, z, heading }) , fill(berries)    a trough there (one), and berries into it;   trough(null): taken away
//   foods()               what lies about: [{ id, kind, x, z, berries, by }]
//   of(id), list()        an animal that has been fed, all of them: { id, kind, name, trust, tame, ph, doing, order, need, stuck, wants, food, water, health (each 0 to 100), fed (berries), feedings, needs (feedings in all), x, z, at }
//   order(id, what, { x, z, r })     a tame one: 'follow' (you), 'stay' (where it is), 'home' (about x, z)
//   way(k), ways          how long it takes: 'sitting', 'days', 'size'
//   tell(k), look(id)     how one can tell: 'nothing' but what it does, or 'light': a small mark of light over the one you look at (look(id), each frame)
//   on(fn)                fn({ what, id, ... }), on the frame it is seen: 'come', 'eat', 'ate' (berries, food, left), 'trust' (trust), 'tame', 'full', 'startled', 'no way', 'lost' (cause)
import * as THREE from 'three';
import { TAME } from '../ecosystem-rt/tamerules.js?v=1';
import { eatsPlants } from './notice.js?v=1';
import { makeMouth } from './mouthto.js?v=1';
import { hash01 } from './driver.js?v=6';

// what is drawn, and how: seconds its head takes to a hand (and per metre of its length), how high the food lies over the ground, a berry's size
export const DRAW = { reach: 0.75, perMetre: 0.055, back: 0.9, heap: 0.07, rim: 0.5, berry: 0.028, face: 1.55, up: 0.7, bend: 0.95 };
export const DOES = { look: 'looking at what you hold', come: 'coming to you', stop: 'stopped, watching you', eat: 'eating', chew: 'chewing', ask: 'waiting for more', startled: 'startled', waits: 'waiting for you to step back', follow: 'coming along', home: 'going back to the lab', greet: 'come to meet you', stay: 'going back to its place' };
const clamp = (x) => Math.max(0, Math.min(1, x)), smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };

export function makeTaming({ L, SPECIES, nameOf, saved = null, heightAt, post, group, stance, bodyOf, say = () => {} }) {
  const half = L.world / 2, mouth = makeMouth(stance), told = new Map(), fns = [], K = new Map(), foods = new Map(); let running = false, awake = false, F = null, keep = saved && Array.isArray(saved.list) ? saved.list : [], heard = 0, wait = [], hand = null, handSent = null, tell = 'nothing', looked = 0, sinceTold = 9, way = saved && TAME.ways[saved.way] ? saved.way : TAME.way, trough = null, nextId = 1, now = 0;
  const people = [], send = (m) => { if (running) post({ type: 'folk', ...m }); }, wake = () => { if (!awake) { awake = true; if (way !== TAME.way) send({ way }); } };
  const foodSent = (f) => ({ id: f.id, kind: f.kind, x: f.x + half, y: f.z + half, n: f.n, forId: f.forId || 0, wx: f.wx || 0, wy: f.wz || 0, out: f.out || 0 });
  // (what lay about when the game was saved: put back as the run begins)
  if (saved) for (const f of saved.foods || []) { foods.set(f.id, { ...f }); nextId = Math.max(nextId, 1 + (+String(f.id).slice(1) || 0)); if (f.kind === 'trough') trough = foods.get(f.id); awake = true; } if (keep.length) awake = true;
  const outFor = (id, high) => { const r = bodyOf(id), B = r && r.body; if (!B || !B.o.visible) return 0; const o = mouth.out(B, high); return o > 0 ? o * DRAW.bend : 0; };          // (a little nearer than its neck stretched straight)

  // ---- what a page asks ----
  const near = (id) => (F && F.round.find((q) => q.id === id)) || null, mine = (id) => (F && F.mine.find((q) => q.id === id)) || null;
  function offers(x, z, r = 12, animals = null) {
    wake(); const out = []; for (const a of animals || items) { if (a.shore) continue; const off = Math.hypot(a.x - x, a.z - z); if (off > r + (a.len || a.long) / 2) continue; const n = near(a.id), m = mine(a.id), why = n ? n.why : a.swim ? 'swims' : !eatsPlants(SPECIES[a.k]) ? (SPECIES[a.k].meat ? 'meat' : 'other') : 'far';
      out.push({ id: a.id, kind: a.sp.id, name: nameOf(a), x: a.x, z: a.z, off, may: !why, why, wants: n ? n.wants : 0, day: n ? n.day : 0, kg: n ? n.kg : 0, needs: n ? n.feeds : 0, trust: m ? m.trust : 0, tame: !!(m && m.tame) }); }
    return out.sort((p, q) => p.off - q.off);
  }
  const card = (m) => { const a = items.find((q) => q.id === m.id), n = near(m.id), sp = SPECIES[m.k]; return { id: m.id, kind: sp.id, name: a ? nameOf(a) : sp.name, trust: m.trust, tame: m.tame, ph: m.ph, doing: DOES[m.ph] || '', order: m.order, need: m.need, stuck: m.stuck, wants: n ? n.wants : null, food: Math.round((1 - m.hunger) * 100), water: Math.round(m.water * 100), health: Math.round(m.health * 100), fed: m.ate, feedings: m.feeds, x: a ? a.x : null, z: a ? a.z : null, at: m.food }; };
  const api = {
    ways: TAME.ways, does: DOES, rules: TAME, offers: (x, z, r) => offers(x, z, r), of: (id) => { const m = mine(id); return m ? card(m) : null; }, list: () => (F ? F.mine.map(card) : []), get lost() { return F ? F.lost.map((q) => ({ ...q, name: SPECIES[q.k].name })) : []; },
    hold({ id = 0, berries = TAME.mouthful, at }) { wake(); const p = at(), fresh = !hand || hand.id !== id; if (hand && fresh) api.letGo(); hand = { ...(hand || {}), key: 'hand', id, at, n: berries, first: berries, out: hand && hand.out ? hand.out : 0 }; hand.out = hand.out || outFor(id, p.y - heightAt(p.x, p.z)); handSent = null; tellHand(true); },
    letGo() { if (!hand) return; hand = null; handSent = null; send({ gone: 'hand' }); },
    get held() { return hand ? { id: hand.id, berries: hand.n } : null; },
    putDown({ x, z, berries = TAME.mouthful, id = 0 }) { wake(); const f = { id: 'h' + nextId++, kind: 'heap', x, z, n: berries, first: berries, forId: id, out: id ? outFor(id, DRAW.heap) : 0 }; foods.set(f.id, f); send({ food: foodSent(f) }); return f.id; },
    takeUp(id) { const f = foods.get(id); if (!f) return 0; foods.delete(id); if (trough === f) trough = null; send({ gone: id }); return f.n; },
    trough(at) { wake(); if (trough) { api.takeUp(trough.id); trough = null; } if (!at) return null; trough = { id: 't' + nextId++, kind: 'trough', x: at.x, z: at.z, heading: at.heading || 0, n: at.berries || 0, first: 60 }; foods.set(trough.id, trough); send({ food: foodSent(trough) }); return trough.id; },
    fill(n) { if (!trough) return 0; trough.n += n; send({ food: foodSent(trough) }); return trough.n; },
    foods: () => [...foods.values()].map((f) => { const q = F && F.foods.find((g) => g.id === f.id); return { id: f.id, kind: f.kind, x: f.x, z: f.z, berries: f.n, by: q ? q.by : 0 }; }),
    order(id, what, o = {}) { const m = mine(id); if (!m || !m.tame) return false; send({ order: { id, what, x: o.x === undefined ? undefined : o.x + half, y: o.z === undefined ? undefined : o.z + half, r: o.r } }); return true; },
    way(k) { if (k && TAME.ways[k]) { way = k; wake(); send({ way }); } return way; }, tell(k) { if (k) tell = k; return tell; }, look(id) { looked = id || 0; }, on(fn) { fns.push(fn); return () => fns.splice(fns.indexOf(fn), 1); },
  };

  // ---- what the simulation is told ----
  function tellHand(all = false) { if (!hand) return; const p = hand.at(), q = [p.x, p.z, p.wx || 0, p.wz || 0]; if (!all && handSent && Math.hypot(q[0] - handSent[0], q[1] - handSent[1]) < 0.06 && Math.hypot(q[2] - handSent[2], q[3] - handSent[3]) < 0.1) return; handSent = q; const f = { id: 'hand', kind: 'hand', x: p.x, z: p.z, n: hand.n, forId: hand.id, wx: p.wx, wz: p.wz, out: hand.out }, m = foodSent(f); if (!all) delete m.n; send({ food: m }); }
  function tellPeople(list, dt) {
    if (!(dt > 0)) return; for (let i = 0; i < Math.max(list.length, people.length); i++) { const q = list[i]; if (!q) { people[i] = null; continue; } const p = people[i] || (people[i] = { x: q.x, y: q.y, z: q.z, v: 0 }), v = Math.hypot(q.x - p.x, q.z - p.z) / dt; p.v += ((v > 12 ? 0 : v) - p.v) * Math.min(1, dt * 5); p.x = q.x; p.y = q.y; p.z = q.z; }
    if (!awake || (sinceTold += dt) < 0.2) return; sinceTold = 0; send({ people: people.filter(Boolean).map((p) => [p.x + half, p.z + half, p.v]) }); tellHand();
  }
  // ---- what it says back (island.js onMsg): kept till the drawing has come to that tick ----
  function heardOf(folk, tick) {
    if (!folk) return; F = folk; if (folk.keep) keep = folk.keep; for (const q of folk.log) if (q.n > heard) { heard = q.n; wait.push(q); }
    for (const m of folk.mine) { let k = K.get(m.id); if (!k) K.set(m.id, k = { id: m.id, q: [], ph: '', at: 0, food: 0, u: 0, up: 0, chew: 0, ct: 0, look: null, spot: null, seen: 0 }); const l = k.q.length ? k.q[k.q.length - 1] : k; if (l.ph !== m.ph || l.at !== m.at) k.q.push({ ph: m.ph, at: m.at, until: m.until, food: m.food }); k.m = m; k.seen = tick; }
    for (const f of folk.foods) { const g = f.id === 'hand' ? hand : foods.get(f.id); if (g && !wait.some((q) => q.what === 'ate' && q.food === f.id)) g.sim = f.n; }
  }

  // ---- each frame ----
  let items = [];
  const spotOf = (food) => { if (food === 'hand') { if (!hand) return null; const p = hand.at(); return { x: p.x, y: p.y + DRAW.berry, z: p.z, hand: true }; } const f = foods.get(food); return f ? { x: f.x, y: heightAt(f.x, f.z) + (f.kind === 'trough' ? DRAW.rim : DRAW.heap), z: f.z, kind: f.kind } : null; };
  // before the animals' clips are chosen: what each is at, by the tick that is drawn (t), and the mood it stands in
  function before(list, t, dt) {
    items = list; now += dt;
    while (wait.length && wait[0].tick <= t + 0.5) { const q = wait.shift(); if (q.what === 'ate') { const g = q.food === 'hand' ? hand : foods.get(q.food); if (g) g.n = q.left; if (q.food !== 'hand' && g && g.kind === 'heap' && !(g.n > 0)) { foods.delete(q.food); send({ gone: q.food }); } } for (const fn of [...fns]) fn(q); }
    if (!K.size) return; const byId = new Map(list.map((a) => [a.id, a]));
    for (const k of K.values()) {
      const a = byId.get(k.id); if (!a) { if (k.seen < t - 60) K.delete(k.id); continue; }
      while (k.q.length && k.q[0].at <= t) { const p = k.q.shift(); k.ph = p.ph; k.at = p.at; k.until = p.until; k.food = p.food || k.food; k.ct = p.ph === 'chew' ? 0 : k.ct; }
      const still = a.v < 0.15, eats = k.ph === 'eat' && still, len = a.len; k.t = t; const spot = k.food && spotOf(k.food); if (spot) k.spot = spot;
      // (the head goes down or out to the food in its own time, and comes up again a little slower; it chews with its head up)
      const secs = (DRAW.reach + DRAW.perMetre * len) * (0.9 + 0.2 * hash01(a.id, 77, 1)); k.u = clamp(k.u + (eats && spot ? dt / secs : -dt / (secs * DRAW.back)));
      const nibbles = eats && k.u > 0.97, chews = k.ph === 'chew' && k.u < 0.6; k.chew += ((nibbles ? 0.55 : chews ? 1 : 0) - k.chew) * Math.min(1, dt * 4); if (k.chew > 0.01) k.ct += dt; else k.ct = 0; k.nib = nibbles ? k.ct : 0;
      // (it looks at the hand, or at you)
      const face = nearestTo(a.x, a.z), looks = still && k.ph && k.ph !== 'chew' && !(k.ph === 'eat' && spot && !spot.hand) && !(k.ph === 'home' || k.ph === 'stay'); const at = looks && (k.ph === 'eat' || k.ph === 'look' || k.ph === 'come') && spot ? spot : looks && face ? { x: face.x, y: face.y + DRAW.face, z: face.z } : null;
      k.up = clamp(k.up + (at ? dt : -dt) / DRAW.up); if (at) k.look = k.look ? mixTo(k.look, at, dt) : { ...at }; else if (k.up <= 0) k.look = null;
      a.tm = k; if (still && k.ph && k.ph !== 'startled') a.mood = k.ph === 'eat' && spot && !spot.hand ? 'heap' : 'hand';
    }
  }
  const mixTo = (p, q, dt) => { const s = 1 - Math.exp(-dt * 6); p.x += (q.x - p.x) * s; p.y += (q.y - p.y) * s; p.z += (q.z - p.z) * s; return p; };
  const nearestTo = (x, z) => { let b = null, bd = Infinity; for (const p of people) { if (!p) continue; const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = p; } } return b; };
  const lookOf = (a) => { const k = a.tm; return k && k.look && k.up > 0 ? { x: k.look.x, y: k.look.y, z: k.look.z, up: smooth(k.up) } : null; };
  // (after the pose is on and the ground is kept clear of)
  function hold(B, a) {
    const k = a.tm; if (!k) return; const s = k.spot, w = smooth(k.u); if (w <= 0 && k.chew < 0.01) { mouth.to(B, null, 0, null); return; }
    let at = null; if (s && w > 0) { const n = k.nib ? 1 : 0; at = { x: s.x, y: s.y + (n ? 0.018 * Math.sin(k.ct * 6.1) : 0), z: s.z }; } mouth.to(B, at, w, k.chew > 0.01 ? { t: k.ct, k: k.chew } : null);
  }

  // ---- the berries, the trough, the mark of light ----
  const MOST = 90, ball = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42 }), MOST); ball.count = 0; ball.frustumCulled = false; ball.castShadow = true; ball.visible = false; group.add(ball); { const c = new THREE.Color(); for (let i = 0; i < MOST; i++) ball.setColorAt(i, c.set('#7c0a10').lerp(new THREE.Color('#e0301f'), 0.35 + 0.6 * hash01(i, 5, 2))); }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  // (how many of a food's berries are to be seen: they go one by one while a mouth is at them)
  const shown = (g, key) => { let n = g.n; for (const k of K.values()) if (k.food === key && k.ph === 'eat' && k.u > 0.97 && k.until > k.at) n -= Math.floor(Math.min(TAME.mouthful, g.n) * clamp((k.t - k.at - 2 * DRAW.reach * 2) / Math.max(1, k.until - k.at - 2 * DRAW.reach * 2))); return Math.max(0, n); };
  function pile(i, n, x, y, z, wide, lay) { for (let j = 0; j < n && i < MOST; j++, i++) { const r = wide * Math.sqrt((j + 0.4) / Math.max(4, n)), a = j * 2.4 + 0.7, up = Math.max(0, wide - r) * 0.45, [px, pz] = [Math.cos(a) * r, Math.sin(a) * r], g = lay ? heightAt(x + px, z + pz) - heightAt(x, z) : 0; ball.setMatrixAt(i, m4.compose(p3.set(x + px, y + up + g + DRAW.berry * 0.8, z + pz), q4.identity(), s3.setScalar(DRAW.berry * (0.85 + 0.3 * hash01(j, 9, 3))))); } return i; }
  let box = null, mark = null;
  function update(dt, camera) {
    let i = 0; if (hand && hand.n > 0) { const p = hand.at(); i = pile(i, Math.min(9, shown(hand, 'hand')), p.x, p.y - DRAW.berry * 0.6, p.z, 0.05, false); }
    for (const f of foods.values()) i = f.kind === 'trough' ? pile(i, Math.min(60, shown(f, f.id)), f.x, heightAt(f.x, f.z) + DRAW.rim - 0.12, f.z, 0.2 + 0.004 * Math.min(60, f.n), false) : pile(i, Math.min(24, shown(f, f.id)), f.x, heightAt(f.x, f.z), f.z, 0.07 + 0.012 * Math.min(24, f.first), true);
    ball.count = i; ball.visible = i > 0; if (i) ball.instanceMatrix.needsUpdate = true;
    if (trough && !box) import('./trough.js?v=1').then((m) => { if (!box && trough) { box = m.makeTrough(); group.add(box); } }).catch((e) => say('The trough could not be drawn: ' + (e.message || e))); if (box) { box.visible = !!trough; if (trough) { box.position.set(trough.x, heightAt(trough.x, trough.z), trough.z); box.rotation.y = trough.heading; } }
    const a = tell === 'light' && looked ? items.find((q) => q.id === looked) : null; if (a && !mark) { mark = 'coming'; import('./tamemark.js?v=1').then((m) => { mark = m.makeMark(); group.add(mark.o); }); }
    if (mark && mark !== 'coming') { const r = a && bodyOf(a.id), B = r && r.body, top = B ? mouth.at(B) : null; mark.step(dt, a && top ? { x: top[0], y: Math.max(top[1], a.y + 1.4) + 0.5 + a.len * 0.09, z: top[2] } : null, a ? (mine(a.id) || { trust: 0 }).trust : 0, camera); }
  }

  return {
    api, before, lookOf, hold, update, told: heardOf, people: tellPeople, mouth, K, get folk() { return F; },
    starts() { running = false; heard = 0; wait = []; F = null; K.clear(); return keep.length ? keep : null; },
    began() { running = true; if (!awake) return; if (way !== TAME.way) send({ way }); for (const f of foods.values()) send({ food: foodSent(f) }); if (hand) { handSent = null; tellHand(true); } },
    saved: () => (keep.length || foods.size ? { tame: { v: 1, way, list: keep, foods: [...foods.values()].map(({ id, kind, x, z, n, first, forId, heading, out }) => ({ id, kind, x, z, n, first, forId, heading, out })) } } : {}),
    dispose() { group.remove(ball); ball.geometry.dispose(); ball.material.dispose(); },
  };
}
